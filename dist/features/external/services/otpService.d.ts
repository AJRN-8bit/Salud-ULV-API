export declare class OtpService {
    private readonly baseUrl;
    private readonly serviceEmail;
    private readonly servicePassword;
    private readonly receiptSecret;
    send(email: string): Promise<void>;
    verify(email: string, otp: string): Promise<boolean>;
    issueVerificationReceipt(email: string): string;
    verifyReceipt(token: string, email: string): boolean;
    private login;
    private resolveProviderUrl;
}
//# sourceMappingURL=otpService.d.ts.map