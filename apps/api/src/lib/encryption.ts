import { randomBytes, createCipheriv, createDecipheriv } from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16; // 128 bits for GCM

interface EncryptionResult {
    ciphertext: string;
    iv: string;
    authTag: string;
    keyId: string;
}

interface DecryptionInput {
    ciphertext: string;
    iv: string;
    authTag: string;
    keyId: string;
}

/**
 * Get encryption key from environment
 * Supports key rotation via keyId
 */
function getEncryptionKey(keyId: string): Buffer {
    const primaryKey = process.env.ENCRYPTION_KEY_PRIMARY;
    const secondaryKey = process.env.ENCRYPTION_KEY_SECONDARY;

    if (keyId === 'primary' && primaryKey) {
        return Buffer.from(primaryKey, 'base64');
    }
    if (keyId === 'secondary' && secondaryKey) {
        return Buffer.from(secondaryKey, 'base64');
    }

    throw new Error(`Encryption key not found for keyId: ${keyId}`);
}

/**
 * Encrypt a plaintext string using AES-256-GCM
 */
export function encrypt(plaintext: string): EncryptionResult {
    const keyId = 'primary';
    const key = getEncryptionKey(keyId);
    const iv = randomBytes(IV_LENGTH);

    const cipher = createCipheriv(ALGORITHM, key, iv);

    let ciphertext = cipher.update(plaintext, 'utf8', 'base64');
    ciphertext += cipher.final('base64');

    const authTag = cipher.getAuthTag();

    return {
        ciphertext,
        iv: iv.toString('base64'),
        authTag: authTag.toString('base64'),
        keyId,
    };
}

/**
 * Decrypt a ciphertext string using AES-256-GCM
 */
export function decrypt(input: DecryptionInput): string {
    const key = getEncryptionKey(input.keyId);
    const iv = Buffer.from(input.iv, 'base64');
    const authTag = Buffer.from(input.authTag, 'base64');

    const decipher = createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);

    let plaintext = decipher.update(input.ciphertext, 'base64', 'utf8');
    plaintext += decipher.final('utf8');

    return plaintext;
}

/**
 * Encrypt a credentials object (multiple key-value pairs)
 * Returns the encrypted data along with encryption metadata
 */
export function encryptCredentials(credentials: Record<string, string>): EncryptionResult {
    const plaintext = JSON.stringify(credentials);
    return encrypt(plaintext);
}

/**
 * Decrypt a credentials object
 */
export function decryptCredentials(input: DecryptionInput): Record<string, string> {
    const plaintext = decrypt(input);
    return JSON.parse(plaintext);
}

/**
 * Generate a new AES-256 encryption key (for setup/rotation)
 * Run this once to generate keys for environment variables
 */
export function generateEncryptionKey(): string {
    return randomBytes(32).toString('base64');
}

/**
 * Helper to create encryption metadata for database storage
 * Combines ciphertext and authTag into a single JSON string for the encryptedCredentials column
 */
export function createEncryptedPayload(result: EncryptionResult): {
    encryptedCredentials: string;
    encryptionKeyId: string;
    encryptionIv: string;
} {
    return {
        encryptedCredentials: JSON.stringify({
            ciphertext: result.ciphertext,
            authTag: result.authTag,
        }),
        encryptionKeyId: result.keyId,
        encryptionIv: result.iv,
    };
}

/**
 * Helper to decrypt credentials from database storage format
 */
export function decryptFromStorage(
    encryptedCredentials: string,
    encryptionKeyId: string,
    encryptionIv: string
): Record<string, string> {
    const { ciphertext, authTag } = JSON.parse(encryptedCredentials);
    return decryptCredentials({
        ciphertext,
        iv: encryptionIv,
        authTag,
        keyId: encryptionKeyId,
    });
}
