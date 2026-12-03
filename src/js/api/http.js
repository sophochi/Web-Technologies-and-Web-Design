import axios from 'axios';

// Vite forwards /api to json-server on port 5174 in development.
// A separate backend can be selected with VITE_API_BASE_URL.
const configuredBaseUrl = import.meta.env?.VITE_API_BASE_URL;

export const api = axios.create({
    baseURL: configuredBaseUrl?.trim() || '/api/topic9',
    timeout: 10000,
    headers: {
        Accept: 'application/json'
    }
});

export default api;
