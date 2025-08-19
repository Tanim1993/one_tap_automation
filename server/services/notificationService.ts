import { MailService } from '@sendgrid/mail';
import { notificationSettings, notifications, type NotificationSettings, type InsertNotification } from '@shared/schema';
import { db } from '../db';
import { eq } from 'drizzle-orm';

interface NotificationData {
  userId: string;
  type: 'test_completion' | 'test_failure' | 'daily_summary';
  title: string;
  message: string;
  projectId?: string;
  executionId?: string;
  testResults?: {
    totalTests: number;
    passedTests: number;
    failedTests: number;
    duration: number;
  };
}

interface WhatsAppMessage {
  to: string;
  text: {
    body: string;
  };
}

interface TeamsMessage {
  "@type": "MessageCard";
  "@context": "http://schema.org/extensions";
  summary: string;
  themeColor: string;
  sections: Array<{
    activityTitle: string;
    activitySubtitle?: string;
    facts?: Array<{
      name: string;
      value: string;
    }>;
    text?: string;
  }>;
}

export class NotificationService {
  private mailService: MailService;

  constructor() {
    this.mailService = new MailService();
    if (process.env.SENDGRID_API_KEY) {
      this.mailService.setApiKey(process.env.SENDGRID_API_KEY);
    }
  }

  async sendNotification(data: NotificationData): Promise<void> {
    // Get user notification settings
    const [settings] = await db
      .select()
      .from(notificationSettings)
      .where(eq(notificationSettings.userId, data.userId));

    if (!settings) {
      console.log('No notification settings found for user:', data.userId);
      return;
    }

    // Check if notification type is enabled
    const isEnabled = this.isNotificationTypeEnabled(settings, data.type);
    if (!isEnabled) {
      console.log(`Notification type ${data.type} is disabled for user:`, data.userId);
      return;
    }

    // Create notification record
    const [notification] = await db
      .insert(notifications)
      .values({
        userId: data.userId,
        projectId: data.projectId,
        executionId: data.executionId,
        type: data.type,
        title: data.title,
        message: data.message,
      })
      .returning();

    // Send notifications via enabled channels
    const promises: Promise<void>[] = [];

    if (settings.emailEnabled === 'true' && settings.emailAddress) {
      promises.push(this.sendEmailNotification(settings, data, notification.id));
    }

    if (settings.whatsappEnabled === 'true' && settings.whatsappNumber) {
      promises.push(this.sendWhatsAppNotification(settings, data, notification.id));
    }

    if (settings.teamsEnabled === 'true' && settings.teamsWebhookUrl) {
      promises.push(this.sendTeamsNotification(settings, data, notification.id));
    }

    await Promise.allSettled(promises);
  }

  private isNotificationTypeEnabled(settings: NotificationSettings, type: string): boolean {
    switch (type) {
      case 'test_completion':
        return settings.testCompletionEnabled === 'true';
      case 'test_failure':
        return settings.testFailureEnabled === 'true';
      case 'daily_summary':
        return settings.dailySummaryEnabled === 'true';
      default:
        return false;
    }
  }

  private async sendEmailNotification(
    settings: NotificationSettings,
    data: NotificationData,
    notificationId: string
  ): Promise<void> {
    try {
      if (!process.env.SENDGRID_API_KEY) {
        throw new Error('SENDGRID_API_KEY not configured');
      }

      const htmlContent = this.generateEmailHTML(data);

      await this.mailService.send({
        to: settings.emailAddress!,
        from: 'notifications@testflow.com',
        subject: data.title,
        html: htmlContent,
        text: data.message,
      });

      await db
        .update(notifications)
        .set({ emailSent: 'true' })
        .where(eq(notifications.id, notificationId));

      console.log('Email notification sent successfully to:', settings.emailAddress);
    } catch (error) {
      console.error('Email notification failed:', error);
      await db
        .update(notifications)
        .set({ emailError: (error as Error).message })
        .where(eq(notifications.id, notificationId));
    }
  }

  private async sendWhatsAppNotification(
    settings: NotificationSettings,
    data: NotificationData,
    notificationId: string
  ): Promise<void> {
    try {
      if (!process.env.WHATSAPP_ACCESS_TOKEN || !process.env.WHATSAPP_PHONE_NUMBER_ID) {
        throw new Error('WhatsApp credentials not configured');
      }

      const message: WhatsAppMessage = {
        to: settings.whatsappNumber!,
        text: {
          body: `${data.title}\n\n${data.message}${this.formatTestResults(data.testResults)}`,
        },
      };

      const response = await fetch(
        `https://graph.facebook.com/v18.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(message),
        }
      );

      if (!response.ok) {
        const errorData = await response.text();
        throw new Error(`WhatsApp API error: ${response.status} - ${errorData}`);
      }

      await db
        .update(notifications)
        .set({ whatsappSent: 'true' })
        .where(eq(notifications.id, notificationId));

      console.log('WhatsApp notification sent successfully to:', settings.whatsappNumber);
    } catch (error) {
      console.error('WhatsApp notification failed:', error);
      await db
        .update(notifications)
        .set({ whatsappError: (error as Error).message })
        .where(eq(notifications.id, notificationId));
    }
  }

  private async sendTeamsNotification(
    settings: NotificationSettings,
    data: NotificationData,
    notificationId: string
  ): Promise<void> {
    try {
      const message: TeamsMessage = {
        "@type": "MessageCard",
        "@context": "http://schema.org/extensions",
        summary: data.title,
        themeColor: data.type === 'test_failure' ? 'FF0000' : '00FF00',
        sections: [
          {
            activityTitle: data.title,
            activitySubtitle: data.message,
            facts: data.testResults ? [
              { name: "Total Tests", value: data.testResults.totalTests.toString() },
              { name: "Passed", value: data.testResults.passedTests.toString() },
              { name: "Failed", value: data.testResults.failedTests.toString() },
              { name: "Duration", value: `${Math.round(data.testResults.duration / 1000)}s` },
            ] : undefined,
          },
        ],
      };

      const response = await fetch(settings.teamsWebhookUrl!, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(message),
      });

      if (!response.ok) {
        const errorData = await response.text();
        throw new Error(`Teams webhook error: ${response.status} - ${errorData}`);
      }

      await db
        .update(notifications)
        .set({ teamsSent: 'true' })
        .where(eq(notifications.id, notificationId));

      console.log('Teams notification sent successfully to:', settings.teamsChannelName);
    } catch (error) {
      console.error('Teams notification failed:', error);
      await db
        .update(notifications)
        .set({ teamsError: (error as Error).message })
        .where(eq(notifications.id, notificationId));
    }
  }

  private generateEmailHTML(data: NotificationData): string {
    const resultsBadge = data.testResults ? 
      `<div style="margin: 20px 0; padding: 15px; background: ${data.type === 'test_failure' ? '#fee' : '#efe'}; border-radius: 8px;">
        <h3>Test Results</h3>
        <p><strong>Total Tests:</strong> ${data.testResults.totalTests}</p>
        <p><strong>Passed:</strong> <span style="color: green;">${data.testResults.passedTests}</span></p>
        <p><strong>Failed:</strong> <span style="color: red;">${data.testResults.failedTests}</span></p>
        <p><strong>Duration:</strong> ${Math.round(data.testResults.duration / 1000)}s</p>
      </div>` : '';

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>${data.title}</title>
      </head>
      <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
        <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2 style="color: ${data.type === 'test_failure' ? '#d32f2f' : '#2e7d32'};">${data.title}</h2>
          <p>${data.message}</p>
          ${resultsBadge}
          <hr style="margin: 30px 0; border: none; border-top: 1px solid #eee;">
          <p style="font-size: 12px; color: #666;">
            This notification was sent by TestFlow. 
            <a href="mailto:support@testflow.com">Contact support</a> if you have questions.
          </p>
        </div>
      </body>
      </html>
    `;
  }

  private formatTestResults(results?: { totalTests: number; passedTests: number; failedTests: number; duration: number }): string {
    if (!results) return '';
    
    return `\n\nTest Results:\n✅ Passed: ${results.passedTests}\n❌ Failed: ${results.failedTests}\n⏱️ Duration: ${Math.round(results.duration / 1000)}s`;
  }

  async getUserNotificationSettings(userId: string): Promise<NotificationSettings | null> {
    const [settings] = await db
      .select()
      .from(notificationSettings)
      .where(eq(notificationSettings.userId, userId));
    
    return settings || null;
  }

  async updateNotificationSettings(userId: string, updates: Partial<NotificationSettings>): Promise<NotificationSettings> {
    const existing = await this.getUserNotificationSettings(userId);
    
    if (existing) {
      const [updated] = await db
        .update(notificationSettings)
        .set({ ...updates, updatedAt: new Date() })
        .where(eq(notificationSettings.userId, userId))
        .returning();
      return updated;
    } else {
      const [created] = await db
        .insert(notificationSettings)
        .values({ userId, ...updates })
        .returning();
      return created;
    }
  }
}

export const notificationService = new NotificationService();