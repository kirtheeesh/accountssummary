import * as XLSX from 'xlsx';

const BASE_URL = '/api';

export async function fetchApi(path: string, options: RequestInit = {}) {
  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
  if (!response.ok) {
    const errorText = await response.text();
    let error;
    try {
        error = JSON.parse(errorText);
    } catch(e) {
        error = { error: errorText || 'Unknown error' };
    }
    throw new Error(error.error || error.message || 'API request failed');
  }
  return response.json();
}

export const api = {
  getStatements: () => fetchApi('/statements'),
  getStatement: (id: string) => fetchApi(`/statements/${id}`),
  getDashboard: (id: string) => fetchApi(`/statements/${id}/dashboard`),
  getReport: (id: string) => fetchApi(`/statements/${id}/report`),
  getBuckets: (id: string) => fetchApi(`/statements/${id}/buckets`),
  
  uploadStatement: async (file: File) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const data = new Uint8Array(e.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: 'array' });
          const firstSheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[firstSheetName];
          const rows = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
          
          const response = await fetch(`${BASE_URL}/statements/upload`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              fileName: file.name,
              rows: rows
            }),
          });
          
          if (!response.ok) {
            const error = await response.json().catch(() => ({ error: 'Upload failed' }));
            reject(new Error(error.error || 'Upload failed'));
          } else {
            resolve(response.json());
          }
        } catch (error) {
          reject(error);
        }
      };
      reader.onerror = reject;
      reader.readAsArrayBuffer(file);
    });
  },
  
  updateDisplayName: (id: string, key: string, displayName: string) => 
    fetchApi(`/statements/${id}/particulars/${encodeURIComponent(key)}/display-name`, {
      method: 'PATCH',
      body: JSON.stringify({ displayName }),
    }),
    
  updateBucket: (id: string, key: string, bucketId: string) => 
    fetchApi(`/statements/${id}/particulars/${encodeURIComponent(key)}/bucket`, {
      method: 'PATCH',
      body: JSON.stringify({ bucketId }),
    }),
    
  createBucket: (id: string, name: string) => 
    fetchApi(`/statements/${id}/buckets`, {
      method: 'POST',
      body: JSON.stringify({ name }),
    }),
};
