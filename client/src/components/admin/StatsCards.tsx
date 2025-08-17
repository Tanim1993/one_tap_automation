import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";

export default function StatsCards() {
  const { data: stats, isLoading } = useQuery({
    queryKey: ["/api/admin/stats"],
    retry: false,
  });

  const statsCards = [
    {
      title: 'Total Projects',
      value: (stats as any)?.totalProjects || 0,
      icon: 'fas fa-project-diagram text-primary',
      bgColor: 'bg-blue-100',
      change: '+12%',
      changeText: 'from last month',
      testId: 'stat-total-projects'
    },
    {
      title: 'Active Users',
      value: (stats as any)?.activeUsers || 0,
      icon: 'fas fa-users text-success',
      bgColor: 'bg-green-100',
      change: '+8%',
      changeText: 'from last month',
      testId: 'stat-active-users'
    },
    {
      title: 'Tests Today',
      value: (stats as any)?.testsToday || 0,
      icon: 'fas fa-play text-warning',
      bgColor: 'bg-amber-100',
      change: '+24%',
      changeText: 'from yesterday',
      testId: 'stat-tests-today'
    },
    {
      title: 'Success Rate',
      value: `${(stats as any)?.successRate || 0}%`,
      icon: 'fas fa-check-circle text-success',
      bgColor: 'bg-green-100',
      change: '+2.1%',
      changeText: 'from last week',
      testId: 'stat-success-rate'
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      {statsCards.map((stat, index) => (
        <Card key={index} className="border border-gray-200 shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">{stat.title}</p>
                <p className="text-3xl font-bold text-gray-900" data-testid={stat.testId}>
                  {isLoading ? '...' : stat.value}
                </p>
              </div>
              <div className={`w-12 h-12 ${stat.bgColor} rounded-lg flex items-center justify-center`}>
                <i className={`${stat.icon} text-xl`}></i>
              </div>
            </div>
            <div className="mt-4 flex items-center text-sm">
              <span className="text-success font-medium">{stat.change}</span>
              <span className="text-gray-600 ml-2">{stat.changeText}</span>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
