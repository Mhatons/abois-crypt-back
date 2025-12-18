import mongoose, { Document, Schema } from 'mongoose';
import crypto from 'crypto';

const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'default_32_characters_long_key!'; // 32 chars
const IV_LENGTH = 16;

function encrypt(text: string): string {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY), iv);
  let encrypted = cipher.update(text);
  encrypted = Buffer.concat([encrypted, cipher.final()]);
  return iv.toString('hex') + ':' + encrypted.toString('hex');
}

function decrypt(text: string): string {
  const [ivHex, encryptedHex] = text.split(':');
  const iv = Buffer.from(ivHex, 'hex');
  const encryptedText = Buffer.from(encryptedHex, 'hex');
  const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY), iv);
  let decrypted = decipher.update(encryptedText);
  decrypted = Buffer.concat([decrypted, decipher.final()]);
  return decrypted.toString();
}

export interface IWalletConnection extends Document {
  userId: string;
  walletKey: string;
  connectionType: 'apiKey' | 'oauth2';
  encryptedCredentials: string;
  connectedAt: Date;
  lastUsed?: Date;
  permissions: string[];
  isActive: boolean;
}

const WalletConnectionSchema = new Schema<IWalletConnection>({
  userId: { type: String, required: true },
  walletKey: { type: String, required: true },
  connectionType: { type: String, enum: ['apiKey', 'oauth2'], required: true },
  encryptedCredentials: { type: String, required: true },
  connectedAt: { type: Date, default: Date.now },
  lastUsed: { type: Date },
  permissions: [{ type: String }],
  isActive: { type: Boolean, default: true },
});

// Encryption middleware
WalletConnectionSchema.pre('save', function (next) {
  if (this.isModified('encryptedCredentials')) {
    this.encryptedCredentials = encrypt(this.encryptedCredentials);
  }
  next();
});

WalletConnectionSchema.methods.decryptCredentials = function () {
  return decrypt(this.encryptedCredentials);
};

export default mongoose.model<IWalletConnection>('WalletConnection', WalletConnectionSchema);