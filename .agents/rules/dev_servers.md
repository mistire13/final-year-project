# Development Server Startup Rule (Backend + Full Expo Mobile & Web)

Whenever starting or restarting the Ankelba development servers:

1. **Always run BOTH Backend and Frontend Expo (Mobile + Web)**:
   - Backend daemon: `cd backend; node server.js` (listening on port `5000`).
   - Frontend Expo daemon: `cd frontend; npx expo start` (without `--localhost`, or with `--tunnel` if testing from an external network) so **both** the Expo Go mobile app (`exp://<LAN-IP>:8081`) and the web portal (`http://localhost:8081`) are available—never run only `--localhost` or only the backend/web build.
   - If testing on an attached Android device or emulator, also ensure `npx expo start --android` / ADB reverse (`adb reverse tcp:5000 tcp:5000` if using `localhost`) is checked when appropriate.

