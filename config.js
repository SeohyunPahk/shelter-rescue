// Static-site configuration. Firebase web config is public, not an admin credential.
export const CONFIG = Object.freeze({
  baseUrl: 'https://seohyunpahk.github.io/shelter-rescue/',
  mode: 'auto', // auto: Firebase when configured, otherwise local. Also: local / firebase.
  // SHA-256 of the default demo code. Change with scripts/hash-code.mjs.
  // Only used by local demo mode. NEVER publish the Firebase gate hash here.
  localRescuerCodeHash: '3038bfb575bee6a0e61945eff8784835bb2c720634e42734678c083994b7f018',
  sessionMinutes: 15,
  firebase: {
    apiKey: '',
    authDomain: '',
    projectId: '',
    appId: '',
  },
  // Optional: local Firebase emulator testing only; leave null for hosting.
  emulators: null, // { auth: 'http://127.0.0.1:9099', firestoreHost: '127.0.0.1', firestorePort: 8080 }
});
