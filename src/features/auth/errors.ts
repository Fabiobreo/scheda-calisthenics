import type { AuthError } from '@supabase/auth-js';
import { AUTH_ERROR_TEXT as T } from './text';

/**
 * Messaggio nella lingua dell'app per un errore di Supabase Auth. Mai il testo grezzo: arriva in inglese, ed è tecnico.
 * Nota: supabase-js restituisce gli errori di rete (AuthRetryableFetchError) invece di lanciarli.
 */
export function authMessage(error: AuthError): string {
  if (error.name === 'AuthRetryableFetchError' || error.status === 0) return T.network;
  switch (error.code) {
    case 'invalid_credentials':
      return T.invalidCredentials;
    case 'email_not_confirmed':
      return T.emailNotConfirmed;
    case 'user_already_exists':
    case 'email_exists':
      return T.userExists;
    case 'weak_password':
      return T.weakPassword;
    case 'same_password':
      return T.samePassword;
    case 'over_email_send_rate_limit':
      return T.emailRateLimit;
    case 'over_request_rate_limit':
      return T.requestRateLimit;
    case 'email_address_invalid':
      return T.emailInvalid;
    case 'signup_disabled':
      return T.signupDisabled;
    case 'reauthentication_needed':
    case 'reauthentication_not_valid':
      return T.reauthenticate;
    case 'email_address_not_authorized':
      return T.emailNotAuthorized;
  }
  if (error.status === 429) return T.requestRateLimit;
  return T.generic;
}
