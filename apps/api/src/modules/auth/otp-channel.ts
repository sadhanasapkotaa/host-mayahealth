// channel-specific transport keeps future whatsapp delivery out of the verification flow.
export interface OtpChannel {
  readonly verifiedVia: 'sms' | 'whatsapp';
  send(phone: string, text: string): Promise<void>;
}

export const OTP_CHANNEL = Symbol('OTP_CHANNEL');
export const OTP_TEXT =
  'Your MayaHealth verification code is {otp}. It expires in 5 minutes. Do not share this code.';
