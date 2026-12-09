import axios from 'axios'
import { API_BASE_URL } from "../../../APP/apiBaseUrl";

export const googleLoginUrl = `${API_BASE_URL}/api/auth/google`;

const api = axios.create({
    baseURL: API_BASE_URL,
    withCredentials: true
})

export async function register({username, email, password}) {
    const response = await api.post('/api/auth/register', {
        username, email, password
    });

    return response.data;
}

export async function resendVerification(email) {
    await api.post('/api/auth/resend-verification', { email });
}

export async function login({email, password}) {
    const response = await api.post('/api/auth/login', {
        email, password
    })
     
    return response.data;
}

export async function getMe() {
    const response = await api.get('/api/auth/get-me')

    return response.data;
}

export async function logout() {
    const response = await api.post('/api/auth/logout')

    return response.data;
}
