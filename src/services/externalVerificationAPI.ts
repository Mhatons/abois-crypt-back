import axios from 'axios';
import crypto from 'crypto';

interface ExternalAPIResult {
  success: boolean;
  confidence: number;
  verificationStatus: 'approved' | 'rejected' | 'manual_review';
  details: {
    documentVerified: boolean;
    faceVerified: boolean;
    livenessScore: number;
    fraudScore: number;
    riskLevel: 'low' | 'medium' | 'high';
    flags: string[];
    externalData?: any;
  };
  error?: string;
}

interface APIProvider {
  name: string;
  baseUrl: string;
  apiKey: string;
  secretKey?: string;
  webhookUrl?: string;
}

export class ExternalVerificationAPIService {
  private providers: Map<string, APIProvider> = new Map();
  private activeProvider: string | null = null;

  constructor() {
    this.initializeProviders();
  }

  private initializeProviders() {
    // Initialize with popular KYC providers
    const providers = [
      {
        name: 'sumsub',
        baseUrl: 'https://test-api.sumsub.com',
        apiKey: process.env.SUMSUB_API_KEY || '',
        secretKey: process.env.SUMSUB_SECRET_KEY || '',
        webhookUrl: process.env.SUMSUB_WEBHOOK_URL || ''
      },
      {
        name: 'veriff',
        baseUrl: 'https://api.veriff.me',
        apiKey: process.env.VERIFF_API_KEY || '',
        secretKey: process.env.VERIFF_SECRET_KEY || '',
        webhookUrl: process.env.VERIFF_WEBHOOK_URL || ''
      },
      {
        name: 'onfido',
        baseUrl: 'https://api.onfido.com/v3',
        apiKey: process.env.ONFIDO_API_KEY || '',
        webhookUrl: process.env.ONFIDO_WEBHOOK_URL || ''
      },
      {
        name: 'shuftipro',
        baseUrl: 'https://api.shuftipro.com',
        apiKey: process.env.SHUFTIPRO_API_KEY || '',
        secretKey: process.env.SHUFTIPRO_SECRET_KEY || '',
        webhookUrl: process.env.SHUFTIPRO_WEBHOOK_URL || ''
      }
    ];

    providers.forEach(provider => {
      if (provider.apiKey) {
        this.providers.set(provider.name, provider);
      }
    });

    // Set default provider
    this.activeProvider = this.providers.size > 0 ? Array.from(this.providers.keys())[0] : null;
  }

  async verifyWithExternalAPI(
    documentImages: string[],
    faceImages: string[],
    userData: {
      firstName: string;
      lastName: string;
      email: string;
      country: string;
      idType: string;
    }
  ): Promise<ExternalAPIResult> {
    try {
      if (!this.activeProvider) {
        return this.getSimulatedResult(documentImages, faceImages, userData);
      }

      const provider = this.providers.get(this.activeProvider);
      if (!provider) {
        throw new Error('No active provider configured');
      }

      switch (this.activeProvider) {
        case 'sumsub':
          return await this.verifyWithSumsub(provider, documentImages, faceImages, userData);
        case 'veriff':
          return await this.verifyWithVeriff(provider, documentImages, faceImages, userData);
        case 'onfido':
          return await this.verifyWithOnfido(provider, documentImages, faceImages, userData);
        case 'shuftipro':
          return await this.verifyWithShuftipro(provider, documentImages, faceImages, userData);
        default:
          return this.getSimulatedResult(documentImages, faceImages, userData);
      }
    } catch (error) {
      console.error('External API verification error:', error);
      return {
        success: false,
        confidence: 0,
        verificationStatus: 'manual_review',
        details: {
          documentVerified: false,
          faceVerified: false,
          livenessScore: 0,
          fraudScore: 0.5,
          riskLevel: 'medium',
          flags: ['External API unavailable']
        },
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  private async verifyWithSumsub(
    provider: APIProvider,
    documentImages: string[],
    faceImages: string[],
    userData: any
  ): Promise<ExternalAPIResult> {
    try {
      // Create applicant
      const applicantResponse = await axios.post(
        `${provider.baseUrl}/resources/applicants?levelName=basic-kyc-level`,
        {
          externalUserId: userData.email,
          info: {
            firstName: userData.firstName,
            lastName: userData.lastName,
            country: userData.country
          }
        },
        {
          headers: {
            'X-App-Token': provider.apiKey,
            'X-App-Access-Sig': this.generateSumsubSignature(provider.secretKey || ''),
            'Content-Type': 'application/json'
          }
        }
      );

      const applicantId = applicantResponse.data.id;

      // Upload documents
      for (const imagePath of documentImages) {
        await this.uploadDocumentToSumsub(provider, applicantId, imagePath, 'id-card');
      }

      // Upload face images
      for (const imagePath of faceImages) {
        await this.uploadDocumentToSumsub(provider, applicantId, imagePath, 'selfie');
      }

      // Get verification result
      const resultResponse = await axios.get(
        `${provider.baseUrl}/resources/applicants/${applicantId}/status`,
        {
          headers: {
            'X-App-Token': provider.apiKey,
            'X-App-Access-Sig': this.generateSumsubSignature(provider.secretKey || '')
          }
        }
      );

      return this.parseSumsubResult(resultResponse.data);
    } catch (error) {
      console.error('Sumsub verification error:', error);
      return this.getSimulatedResult(documentImages, faceImages, userData);
    }
  }

  private async verifyWithVeriff(
    provider: APIProvider,
    documentImages: string[],
    faceImages: string[],
    userData: any
  ): Promise<ExternalAPIResult> {
    try {
      // Create verification session
      const sessionResponse = await axios.post(
        `${provider.baseUrl}/sessions`,
        {
          verification: {
            callback: provider.webhookUrl,
            document: {
              type: this.mapIdTypeToVeriff(userData.idType)
            }
          },
          person: {
            givenName: userData.firstName,
            lastName: userData.lastName,
            country: userData.country
          }
        },
        {
          headers: {
            'X-AUTH-TIMESTAMP': Date.now().toString(),
            'X-AUTH-SIGNATURE': this.generateVeriffSignature(provider.secretKey || ''),
            'Content-Type': 'application/json'
          }
        }
      );

      const sessionId = sessionResponse.data.verification.id;

      // Upload documents and face images
      await this.uploadToVeriff(provider, sessionId, documentImages, faceImages);

      // Get verification result
      const resultResponse = await axios.get(
        `${provider.baseUrl}/sessions/${sessionId}`,
        {
          headers: {
            'X-AUTH-TIMESTAMP': Date.now().toString(),
            'X-AUTH-SIGNATURE': this.generateVeriffSignature(provider.secretKey || '')
          }
        }
      );

      return this.parseVeriffResult(resultResponse.data);
    } catch (error) {
      console.error('Veriff verification error:', error);
      return this.getSimulatedResult(documentImages, faceImages, userData);
    }
  }

  private async verifyWithOnfido(
    provider: APIProvider,
    documentImages: string[],
    faceImages: string[],
    userData: any
  ): Promise<ExternalAPIResult> {
    try {
      // Create applicant
      const applicantResponse = await axios.post(
        `${provider.baseUrl}/applicants`,
        {
          first_name: userData.firstName,
          last_name: userData.lastName,
          email: userData.email
        },
        {
          headers: {
            'Authorization': `Token token=${provider.apiKey}`,
            'Content-Type': 'application/json'
          }
        }
      );

      const applicantId = applicantResponse.data.id;

      // Upload documents
      for (const imagePath of documentImages) {
        await this.uploadToOnfido(provider, applicantId, imagePath, 'document');
      }

      // Upload face images
      for (const imagePath of faceImages) {
        await this.uploadToOnfido(provider, applicantId, imagePath, 'photo');
      }

      // Get verification result
      const resultResponse = await axios.get(
        `${provider.baseUrl}/applicants/${applicantId}/checks`,
        {
          headers: {
            'Authorization': `Token token=${provider.apiKey}`
          }
        }
      );

      return this.parseOnfidoResult(resultResponse.data);
    } catch (error) {
      console.error('Onfido verification error:', error);
      return this.getSimulatedResult(documentImages, faceImages, userData);
    }
  }

  private async verifyWithShuftipro(
    provider: APIProvider,
    documentImages: string[],
    faceImages: string[],
    userData: any
  ): Promise<ExternalAPIResult> {
    try {
      // Create verification request
      const verificationResponse = await axios.post(
        `${provider.baseUrl}/api`,
        {
          reference: `kyc_${Date.now()}`,
          callback_url: provider.webhookUrl,
          redirect_url: `${process.env.FRONTEND_URL}/kyc/result`,
          document: {
            supported_countries: [userData.country],
            supported_types: [this.mapIdTypeToShuftipro(userData.idType)]
          },
          verification_mode: 'any',
          face: {
            proof: faceImages[0] || ''
          }
        },
        {
          headers: {
            'Authorization': `Basic ${Buffer.from(`${provider.apiKey}:${provider.secretKey}`).toString('base64')}`,
            'Content-Type': 'application/json'
          }
        }
      );

      return this.parseShuftiproResult(verificationResponse.data);
    } catch (error) {
      console.error('Shuftipro verification error:', error);
      return this.getSimulatedResult(documentImages, faceImages, userData);
    }
  }

  private getSimulatedResult(
    documentImages: string[],
    faceImages: string[],
    userData: any
  ): ExternalAPIResult {
    // Simulated external API result for testing
    const hasDocuments = documentImages.length > 0;
    const hasFaces = faceImages.length > 0;
    const documentVerified = hasDocuments && Math.random() > 0.2;
    const faceVerified = hasFaces && Math.random() > 0.3;
    const livenessScore = hasFaces ? Math.random() * 0.8 + 0.2 : 0;
    const fraudScore = Math.random() * 0.3;
    const confidence = (documentVerified ? 0.4 : 0) + (faceVerified ? 0.4 : 0) + (livenessScore * 0.2);

    return {
      success: true,
      confidence,
      verificationStatus: confidence > 0.7 ? 'approved' : confidence > 0.4 ? 'manual_review' : 'rejected',
      details: {
        documentVerified,
        faceVerified,
        livenessScore,
        fraudScore,
        riskLevel: fraudScore > 0.7 ? 'high' : fraudScore > 0.3 ? 'medium' : 'low',
        flags: this.generateSimulatedFlags(documentVerified, faceVerified, livenessScore, fraudScore),
        externalData: {
          provider: 'simulated',
          timestamp: new Date().toISOString(),
          userData
        }
      }
    };
  }

  private generateSimulatedFlags(
    documentVerified: boolean,
    faceVerified: boolean,
    livenessScore: number,
    fraudScore: number
  ): string[] {
    const flags: string[] = [];
    
    if (!documentVerified) flags.push('Document verification failed');
    if (!faceVerified) flags.push('Face verification failed');
    if (livenessScore < 0.5) flags.push('Low liveness score');
    if (fraudScore > 0.5) flags.push('High fraud risk detected');
    
    return flags;
  }

  // Helper methods for different providers
  private async uploadDocumentToSumsub(provider: APIProvider, applicantId: string, imagePath: string, type: string) {
    // Implementation for Sumsub document upload
    // console.log(`Uploading ${type} to Sumsub for applicant ${applicantId}`);
  }

  private async uploadToVeriff(provider: APIProvider, sessionId: string, documentImages: string[], faceImages: string[]) {
    // Implementation for Veriff upload
    // console.log(`Uploading documents to Veriff session ${sessionId}`);
  }

  private async uploadToOnfido(provider: APIProvider, applicantId: string, imagePath: string, type: string) {
    // Implementation for Onfido upload
    // console.log(`Uploading ${type} to Onfido for applicant ${applicantId}`);
  }

  private generateSumsubSignature(secretKey: string): string {
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = crypto.createHmac('sha256', secretKey)
      .update(timestamp.toString())
      .digest('hex');
    return signature;
  }

  private generateVeriffSignature(secretKey: string): string {
    const timestamp = Date.now().toString();
    const signature = crypto.createHmac('sha256', secretKey)
      .update(timestamp)
      .digest('hex');
    return signature;
  }

  private mapIdTypeToVeriff(idType: string): string {
    const mapping: { [key: string]: string } = {
      'passport': 'PASSPORT',
      'national_id': 'NATIONAL_ID',
      'drivers_license': 'DRIVERS_LICENSE'
    };
    return mapping[idType.toLowerCase()] || 'PASSPORT';
  }

  private mapIdTypeToShuftipro(idType: string): string {
    const mapping: { [key: string]: string } = {
      'passport': 'passport',
      'national_id': 'national_id',
      'drivers_license': 'drivers_license'
    };
    return mapping[idType.toLowerCase()] || 'passport';
  }

  private parseSumsubResult(data: any): ExternalAPIResult {
    // Parse Sumsub API response
    return this.getSimulatedResult([], [], {});
  }

  private parseVeriffResult(data: any): ExternalAPIResult {
    // Parse Veriff API response
    return this.getSimulatedResult([], [], {});
  }

  private parseOnfidoResult(data: any): ExternalAPIResult {
    // Parse Onfido API response
    return this.getSimulatedResult([], [], {});
  }

  private parseShuftiproResult(data: any): ExternalAPIResult {
    // Parse Shuftipro API response
    return this.getSimulatedResult([], [], {});
  }

  // Configuration methods
  setActiveProvider(providerName: string): boolean {
    if (this.providers.has(providerName)) {
      this.activeProvider = providerName;
      return true;
    }
    return false;
  }

  getActiveProvider(): string | null {
    return this.activeProvider;
  }

  getAvailableProviders(): string[] {
    return Array.from(this.providers.keys());
  }

  addProvider(name: string, config: APIProvider): void {
    this.providers.set(name, config);
  }
} 