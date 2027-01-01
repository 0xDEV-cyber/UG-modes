import { initializeApp } from 'firebase/app';
import {
  getAuth,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  type ConfirmationResult,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
// Pass explicit firestoreDatabaseId so we connect to the provisioned Enterprise database
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
auth.useDeviceLanguage();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    phoneNumber?: string | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
      phoneNumber?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      phoneNumber: auth.currentUser?.phoneNumber,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
          phoneNumber: provider.phoneNumber,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

let activeRecaptcha: RecaptchaVerifier | null = null;
let activeRecaptchaContainerId: string | null = null;

export function clearRecaptchaVerifier(): void {
  if (activeRecaptcha) {
    try {
      activeRecaptcha.clear();
    } catch {
      // Ignore cleanup errors if DOM element was already removed
    }
    activeRecaptcha = null;
    activeRecaptchaContainerId = null;
  }
  const el = document.getElementById('recaptcha-container');
  if (el) {
    el.innerHTML = '';
  }
}

export function getOrCreateRecaptchaVerifier(
  containerId: string,
  size: 'normal' | 'invisible' = 'normal',
  onExpired?: () => void
): RecaptchaVerifier {
  if (activeRecaptcha && activeRecaptchaContainerId === containerId) {
    return activeRecaptcha;
  }
  clearRecaptchaVerifier();
  const container = document.getElementById(containerId);
  if (!container) {
    throw new Error('Security verification container is not ready. Please try again.');
  }
  const verifier = new RecaptchaVerifier(auth, container, {
    size,
    'expired-callback': () => {
      onExpired?.();
    },
  });
  activeRecaptcha = verifier;
  activeRecaptchaContainerId = containerId;
  return verifier;
}

export async function sendPhoneOtp(
  phoneNumberE164: string,
  verifier: RecaptchaVerifier
): Promise<ConfirmationResult> {
  return signInWithPhoneNumber(auth, phoneNumberE164, verifier);
}

export async function verifyPhoneOtp(
  confirmationResult: ConfirmationResult,
  sixDigitCode: string
) {
  return confirmationResult.confirm(sixDigitCode);
}
