// Where the app talks to the Django API. Override with EXPO_PUBLIC_API_URL when the
// phone is not on the same host as the backend (Android emulator: http://10.0.2.2:8000,
// a real phone: http://<your-computer-ip>:8000).
export const API_BASE = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000/api/v1').replace(/\/+$/, '')
