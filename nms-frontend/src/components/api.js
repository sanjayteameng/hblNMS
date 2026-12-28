import axios from 'axios';
import { API_BASE_URL } from '../config';

// Custom Axios instance without interceptors
const axiosNoIntercept = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

export default axiosNoIntercept;