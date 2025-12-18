import { ExternalVerificationAPIService } from './externalVerificationAPI';
import { AIVerificationService } from './aiVerification';
import sharp from 'sharp';

interface VerificationResult {
  success: boolean;
  confidence: number;
  verificationStatus: 'approved' | 'rejected' | 'manual_review';
  documentVerified: boolean;
  faceVerified: boolean;
  livenessScore: number;
  flags: string[];
}

interface DocumentVerification {
  verified: boolean;
  flags: string[];
}

interface FaceVerification {
  verified: boolean;
  flags: string[];
}

interface LivenessDetection {
  score: number;
  flags: string[];
}

interface EnhancedVerificationResult {
  success: boolean;
  confidence: number;
  verificationStatus: 'approved' | 'rejected' | 'manual_review';
  internalAI: {
    documentVerified: boolean;
    faceVerified: boolean;
    livenessScore: number;
    riskLevel: 'low' | 'medium' | 'high';
    flags: string[];
  };
  externalAPI: {
    documentVerified: boolean;
    faceVerified: boolean;
    livenessScore: number;
    riskLevel: 'low' | 'medium' | 'high';
    flags: string[];
    provider: string;
  };
  combinedScore: number;
  finalDecision: 'approved' | 'rejected' | 'manual_review';
  reasoning: string[];
}

export class EnhancedAIVerificationService {
  private aiService: AIVerificationService;
  private externalAPIService: ExternalVerificationAPIService;

  constructor() {
    this.aiService = new AIVerificationService();
    this.externalAPIService = new ExternalVerificationAPIService();
  }

  async performEnhancedVerification(
    documentImages: string[],
    faceImages: string[],
    userData: {
      firstName: string;
      lastName: string;
      email: string;
      country: string;
      idType: string;
    }
  ): Promise<EnhancedVerificationResult> {
    try {
      // Run internal AI verification
      const internalResult = await this.performBasicVerification(documentImages, faceImages, userData);
      
      // Run external API verification
      const externalResult = await this.externalAPIService.verifyWithExternalAPI(
        documentImages,
        faceImages,
        userData
      );

      // Combine results using weighted scoring
      const combinedResult = this.combineResults(internalResult, externalResult);
      
      return combinedResult;
    } catch (error) {
      console.error('Enhanced verification error:', error);
      return this.getFallbackResult();
    }
  }

  private async performBasicVerification(
    documentImages: string[],
    faceImages: string[],
    userData: any
  ): Promise<VerificationResult> {
    try {
      // Document verification
      const documentResult = await this.verifyDocument(documentImages[0]);
      
      // Face verification
      const faceResult = await this.verifyFace(faceImages[0]);
      
      // Liveness detection
      const livenessResult = await this.detectLiveness(faceImages[0]);
      
      // Calculate confidence score
      const confidence = this.calculateConfidence(documentResult, faceResult, livenessResult);
      
      return {
        success: true,
        confidence,
        verificationStatus: confidence > 0.7 ? 'approved' : confidence > 0.4 ? 'manual_review' : 'rejected',
        documentVerified: documentResult.verified,
        faceVerified: faceResult.verified,
        livenessScore: livenessResult.score,
        flags: [
          ...documentResult.flags,
          ...faceResult.flags,
          ...livenessResult.flags
        ]
      };
    } catch (error) {
      console.error('Basic verification error:', error);
      return {
        success: false,
        confidence: 0,
        verificationStatus: 'manual_review',
        documentVerified: false,
        faceVerified: false,
        livenessScore: 0,
        flags: ['Verification failed']
      };
    }
  }

  private async verifyDocument(imagePath: string): Promise<DocumentVerification> {
    try {
      // Simulated document verification
      const verified = Math.random() > 0.2;
      const flags: string[] = [];
      
      if (!verified) {
        flags.push('Document verification failed');
      }
      
      return {
        verified,
        flags
      };
    } catch (error) {
      return {
        verified: false,
        flags: ['Document verification error']
      };
    }
  }

  private async verifyFace(imagePath: string): Promise<FaceVerification> {
    try {
      // Simulated face verification
      const verified = Math.random() > 0.3;
      const flags: string[] = [];
      
      if (!verified) {
        flags.push('Face verification failed');
      }
      
      return {
        verified,
        flags
      };
    } catch (error) {
      return {
        verified: false,
        flags: ['Face verification error']
      };
    }
  }

  private async detectLiveness(imagePath: string): Promise<LivenessDetection> {
    try {
      // Simulated liveness detection
      const score = Math.random() * 0.8 + 0.2;
      const flags: string[] = [];
      
      if (score < 0.5) {
        flags.push('Low liveness score');
      }
      
      return {
        score,
        flags
      };
    } catch (error) {
      return {
        score: 0,
        flags: ['Liveness detection error']
      };
    }
  }

  private calculateConfidence(
    documentResult: DocumentVerification,
    faceResult: FaceVerification,
    livenessResult: LivenessDetection
  ): number {
    let confidence = 0;
    
    if (documentResult.verified) confidence += 0.4;
    if (faceResult.verified) confidence += 0.4;
    confidence += livenessResult.score * 0.2;
    
    return Math.min(confidence, 1);
  }

  private combineResults(
    internalResult: any,
    externalResult: any
  ): EnhancedVerificationResult {
    // Weight internal AI (60%) and external API (40%)
    const internalWeight = 0.6;
    const externalWeight = 0.4;

    // Calculate combined confidence score
    const internalConfidence = internalResult.confidence || 0;
    const externalConfidence = externalResult.confidence || 0;
    const combinedScore = (internalConfidence * internalWeight) + (externalConfidence * externalWeight);

    // Determine final decision based on combined score and individual results
    const finalDecision = this.determineFinalDecision(combinedScore, internalResult, externalResult);
    
    // Generate reasoning for the decision
    const reasoning = this.generateReasoning(internalResult, externalResult, combinedScore);

    return {
      success: true,
      confidence: combinedScore,
      verificationStatus: finalDecision,
      internalAI: {
        documentVerified: internalResult.documentVerified || false,
        faceVerified: internalResult.faceVerified || false,
        livenessScore: internalResult.livenessScore || 0,
        riskLevel: 'medium',
        flags: internalResult.flags || []
      },
      externalAPI: {
        documentVerified: externalResult.details?.documentVerified || false,
        faceVerified: externalResult.details?.faceVerified || false,
        livenessScore: externalResult.details?.livenessScore || 0,
        riskLevel: 'medium',
        flags: externalResult.details?.flags || [],
        provider: externalResult.details?.externalData?.provider || 'unknown'
      },
      combinedScore,
      finalDecision,
      reasoning
    };
  }

  private determineFinalDecision(
    combinedScore: number,
    internalResult: any,
    externalResult: any
  ): 'approved' | 'rejected' | 'manual_review' {
    // High confidence from both sources
    if (combinedScore >= 0.8) {
      return 'approved';
    }

    // Low confidence from both sources
    if (combinedScore <= 0.3) {
      return 'rejected';
    }

    // Check for conflicting results
    const internalApproved = internalResult.verificationStatus === 'approved';
    const externalApproved = externalResult.verificationStatus === 'approved';
    
    if (internalApproved !== externalApproved) {
      return 'manual_review';
    }

    // Default to manual review for medium confidence
    return 'manual_review';
  }

  private generateReasoning(
    internalResult: any,
    externalResult: any,
    combinedScore: number
  ): string[] {
    const reasoning: string[] = [];

    // Add internal AI reasoning
    if (internalResult.documentVerified) {
      reasoning.push('Internal AI: Document verification passed');
    } else {
      reasoning.push('Internal AI: Document verification failed');
    }

    if (internalResult.faceVerified) {
      reasoning.push('Internal AI: Face verification passed');
    } else {
      reasoning.push('Internal AI: Face verification failed');
    }

    if (internalResult.livenessScore > 0.7) {
      reasoning.push('Internal AI: High liveness score detected');
    } else if (internalResult.livenessScore < 0.3) {
      reasoning.push('Internal AI: Low liveness score detected');
    }

    // Add external API reasoning
    if (externalResult.details?.documentVerified) {
      reasoning.push(`External API (${externalResult.details?.externalData?.provider || 'unknown'}): Document verification passed`);
    } else {
      reasoning.push(`External API (${externalResult.details?.externalData?.provider || 'unknown'}): Document verification failed`);
    }

    if (externalResult.details?.faceVerified) {
      reasoning.push(`External API (${externalResult.details?.externalData?.provider || 'unknown'}): Face verification passed`);
    } else {
      reasoning.push(`External API (${externalResult.details?.externalData?.provider || 'unknown'}): Face verification failed`);
    }

    // Add combined score reasoning
    if (combinedScore >= 0.8) {
      reasoning.push(`Combined confidence score: ${(combinedScore * 100).toFixed(1)}% - High confidence from both systems`);
    } else if (combinedScore <= 0.3) {
      reasoning.push(`Combined confidence score: ${(combinedScore * 100).toFixed(1)}% - Low confidence from both systems`);
    } else {
      reasoning.push(`Combined confidence score: ${(combinedScore * 100).toFixed(1)}% - Medium confidence, requires manual review`);
    }

    return reasoning;
  }

  private getFallbackResult(): EnhancedVerificationResult {
    return {
      success: false,
      confidence: 0,
      verificationStatus: 'manual_review',
      internalAI: {
        documentVerified: false,
        faceVerified: false,
        livenessScore: 0,
        riskLevel: 'medium',
        flags: ['Verification system unavailable']
      },
      externalAPI: {
        documentVerified: false,
        faceVerified: false,
        livenessScore: 0,
        riskLevel: 'medium',
        flags: ['External API unavailable'],
        provider: 'none'
      },
      combinedScore: 0,
      finalDecision: 'manual_review',
      reasoning: ['Verification systems temporarily unavailable - manual review required']
    };
  }

  // Configuration methods
  setExternalProvider(providerName: string): boolean {
    return this.externalAPIService.setActiveProvider(providerName);
  }

  getActiveExternalProvider(): string | null {
    return this.externalAPIService.getActiveProvider();
  }

  getAvailableExternalProviders(): string[] {
    return this.externalAPIService.getAvailableProviders();
  }
} 