// Static-site configuration. Firebase web config is public, not an admin credential.
export const CONFIG = Object.freeze({
  baseUrl: 'https://seohyunpahk.github.io/shelter-rescue/',
  mode: 'auto', // auto: Firebase when configured, otherwise local. Also: local / firebase.
  // SHA-256 of the default demo code. Change with scripts/hash-code.mjs.
  // Only used by local demo mode. NEVER publish the Firebase gate hash here.
  localRescuerCodeHash: 'f2978ea1ceaef7962f641fec7e7a4f943a821e4a98bb81a70e21419ea839ca7b',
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
