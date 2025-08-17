import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";

interface FileUploadProps {
  onFileSelect: (file: File | null) => void;
  selectedFile: File | null;
  accept: string;
  maxSize: number; // in MB
  description: string;
  "data-testid"?: string;
}

export default function FileUpload({ 
  onFileSelect, 
  selectedFile, 
  accept, 
  maxSize, 
  description,
  "data-testid": testId 
}: FileUploadProps) {
  const [error, setError] = useState<string | null>(null);

  const onDrop = useCallback((acceptedFiles: File[], rejectedFiles: any[]) => {
    setError(null);

    if (rejectedFiles.length > 0) {
      const rejection = rejectedFiles[0];
      if (rejection.errors.some((error: any) => error.code === 'file-too-large')) {
        setError(`File is too large. Maximum size is ${maxSize}MB.`);
      } else if (rejection.errors.some((error: any) => error.code === 'file-invalid-type')) {
        setError(`Invalid file type. Please upload a ${accept} file.`);
      } else {
        setError('File upload failed. Please try again.');
      }
      return;
    }

    if (acceptedFiles.length > 0) {
      onFileSelect(acceptedFiles[0]);
    }
  }, [onFileSelect, maxSize, accept]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/json': accept.includes('.json') ? ['.json'] : [],
      'text/plain': accept.includes('.env') ? ['.env'] : [],
      'application/octet-stream': accept.includes('.env') ? ['.env'] : [],
    },
    maxFiles: 1,
    maxSize: maxSize * 1024 * 1024, // Convert MB to bytes
  });

  const removeFile = () => {
    onFileSelect(null);
    setError(null);
  };

  const getFileIcon = (fileName: string) => {
    if (fileName.endsWith('.json')) {
      return 'fas fa-file-code text-blue-600';
    } else if (fileName.endsWith('.env')) {
      return 'fas fa-file-alt text-green-600';
    }
    return 'fas fa-file text-gray-600';
  };

  return (
    <div className="space-y-2" data-testid={testId}>
      {selectedFile ? (
        <div className="border border-gray-300 rounded-lg p-4 bg-gray-50">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-white rounded-lg border flex items-center justify-center">
                <i className={getFileIcon(selectedFile.name)}></i>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900" data-testid={`${testId}-filename`}>
                  {selectedFile.name}
                </p>
                <p className="text-xs text-gray-500">
                  {(selectedFile.size / 1024).toFixed(1)} KB
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={removeFile}
              className="text-gray-400 hover:text-error p-1"
              data-testid={`${testId}-remove`}
            >
              <i className="fas fa-times"></i>
            </button>
          </div>
        </div>
      ) : (
        <div
          {...getRootProps()}
          className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${
            isDragActive
              ? 'border-primary bg-blue-50'
              : error
              ? 'border-red-300 bg-red-50'
              : 'border-gray-300 hover:border-primary hover:bg-gray-50'
          }`}
          data-testid={`${testId}-dropzone`}
        >
          <input {...getInputProps()} data-testid={`${testId}-input`} />
          <div className="mx-auto w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center mb-4">
            <i className={`${error ? 'fas fa-exclamation-triangle text-error' : 'fas fa-file-upload text-gray-400'} text-xl`}></i>
          </div>
          
          {error ? (
            <div>
              <p className="text-sm text-error font-medium mb-2">Upload Failed</p>
              <p className="text-sm text-red-700">{error}</p>
            </div>
          ) : isDragActive ? (
            <div>
              <p className="text-sm text-primary font-medium mb-2">Drop the file here</p>
              <p className="text-xs text-blue-600">Release to upload</p>
            </div>
          ) : (
            <div>
              <p className="text-sm text-gray-600 mb-2">Drop your file here or</p>
              <button 
                type="button" 
                className="text-primary hover:text-blue-600 text-sm font-medium"
                data-testid={`${testId}-browse`}
              >
                browse files
              </button>
              <p className="text-xs text-gray-500 mt-2">{description}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
