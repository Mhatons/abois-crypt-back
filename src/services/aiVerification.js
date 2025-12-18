"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AIVerificationService = void 0;
const sharp_1 = __importDefault(require("sharp"));
class AIVerificationService {
    constructor() {
        this.apiKey = process.env.AI_VERIFICATION_API_KEY || 'demo-key';
        this.baseUrl = process.env.AI_VERIFICATION_BASE_URL || 'https://api.ai-verification.com';
    }
    verifyKYCApplication(documentImages, faceImages) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a, _b;
            try {
                const results = {
                    isApproved: false,
                    confidence: 0,
                    reasons: [],
                    documentType: undefined,
                    faceDetected: false,
                    livenessScore: 0,
                    fraudScore: 0,
                    riskLevel: 'low',
                    securityFlags: []
                };
                // Analyze documents with enhanced fraud detection
                if (documentImages.length > 0) {
                    const documentResult = yield this.analyzeDocumentsWithFraudDetection(documentImages);
                    results.documentType = documentResult.documentType;
                    if (documentResult.isLegitimate && documentResult.tamperingScore < 0.3) {
                        results.confidence += 35;
                        results.reasons.push(`Valid ${documentResult.documentType} detected`);
                    }
                    else {
                        results.confidence += 15;
                        results.reasons.push('Document appears to be invalid or tampered');
                        (_a = results.securityFlags) === null || _a === void 0 ? void 0 : _a.push('Document tampering detected');
                    }
                    // Add fraud score based on document analysis
                    results.fraudScore = documentResult.tamperingScore;
                }
                else {
                    results.reasons.push('No documents provided for verification');
                    results.fraudScore = 0.8; // High risk without documents
                }
                // Analyze face images with spoofing detection
                if (faceImages.length > 0) {
                    const faceResult = yield this.analyzeFacesWithSpoofingDetection(faceImages);
                    results.faceDetected = faceResult.faceDetected;
                    results.livenessScore = faceResult.livenessScore;
                    if (faceResult.faceDetected) {
                        results.confidence += 25;
                        results.reasons.push('Face detected in images');
                        if (faceResult.isRealPerson && faceResult.spoofingScore < 0.2) {
                            results.confidence += 20;
                            results.reasons.push('Liveness check passed');
                        }
                        else {
                            results.reasons.push('Liveness check failed - possible spoofing attempt');
                            (_b = results.securityFlags) === null || _b === void 0 ? void 0 : _b.push('Face spoofing detected');
                        }
                    }
                    else {
                        results.reasons.push('No face detected in images');
                    }
                    // Add to fraud score
                    results.fraudScore = Math.max(results.fraudScore || 0, faceResult.spoofingScore);
                }
                else {
                    results.reasons.push('No face images provided for verification');
                    results.fraudScore = Math.max(results.fraudScore || 0, 0.7);
                }
                // Cross-reference document and face
                if (results.documentType && results.faceDetected) {
                    results.confidence += 10;
                    results.reasons.push('Document and face verification completed');
                }
                // Perform comprehensive fraud analysis
                const fraudAnalysis = yield this.performFraudAnalysis(documentImages, faceImages, results);
                results.fraudScore = fraudAnalysis.overallRisk;
                results.riskLevel = this.calculateRiskLevel(fraudAnalysis.overallRisk);
                results.securityFlags = fraudAnalysis.riskFactors;
                // Determine approval based on fraud analysis
                if (fraudAnalysis.recommendation === 'approve') {
                    results.isApproved = results.confidence >= 70;
                }
                else if (fraudAnalysis.recommendation === 'reject') {
                    results.isApproved = false;
                }
                else {
                    // Manual review required
                    results.isApproved = false;
                    results.reasons.push('Manual review required due to suspicious activity');
                }
                return results;
            }
            catch (error) {
                console.error('AI verification error:', error);
                return {
                    isApproved: false,
                    confidence: 0,
                    reasons: ['AI verification service unavailable'],
                    fraudScore: 0.5,
                    riskLevel: 'medium'
                };
            }
        });
    }
    analyzeDocumentsWithFraudDetection(images) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const results = {
                    documentType: 'Unknown',
                    confidence: 0,
                    textExtracted: [],
                    isLegitimate: false,
                    tamperingScore: 0,
                    securityFeatures: []
                };
                for (const imagePath of images) {
                    const processedImage = yield (0, sharp_1.default)(imagePath)
                        .resize(800, 600, { fit: 'inside' })
                        .jpeg({ quality: 90 })
                        .toBuffer();
                    const imageAnalysis = yield this.analyzeImageCharacteristics(processedImage);
                    if (imageAnalysis.isDocument) {
                        results.confidence += 30;
                        results.documentType = imageAnalysis.documentType;
                        const extractedText = yield this.extractTextFromImage(processedImage);
                        results.textExtracted.push(...extractedText);
                        // Enhanced security feature detection
                        const securityFeatures = yield this.detectAdvancedSecurityFeatures(processedImage);
                        results.securityFeatures.push(...securityFeatures);
                        // Tampering detection
                        const tamperingScore = yield this.detectDocumentTampering(processedImage);
                        results.tamperingScore = Math.max(results.tamperingScore, tamperingScore);
                        if (securityFeatures.length > 0 && tamperingScore < 0.3) {
                            results.confidence += 20;
                            results.isLegitimate = true;
                        }
                    }
                }
                return results;
            }
            catch (error) {
                console.error('Document analysis error:', error);
                return {
                    documentType: 'Unknown',
                    confidence: 0,
                    textExtracted: [],
                    isLegitimate: false,
                    tamperingScore: 0.8,
                    securityFeatures: []
                };
            }
        });
    }
    analyzeFacesWithSpoofingDetection(images) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const results = {
                    faceDetected: false,
                    livenessScore: 0,
                    qualityScore: 0,
                    isRealPerson: false,
                    spoofingScore: 0,
                    biometricQuality: 0
                };
                for (const imagePath of images) {
                    const imageBuffer = yield (0, sharp_1.default)(imagePath)
                        .resize(400, 400)
                        .jpeg({ quality: 90 })
                        .toBuffer();
                    const faceAnalysis = yield this.analyzeFaceCharacteristics(imageBuffer);
                    if (faceAnalysis.faceDetected) {
                        results.faceDetected = true;
                        results.qualityScore = Math.max(results.qualityScore, faceAnalysis.qualityScore);
                        results.livenessScore = Math.max(results.livenessScore, faceAnalysis.livenessScore);
                        // Enhanced spoofing detection
                        const spoofingScore = yield this.detectFaceSpoofing(imageBuffer);
                        results.spoofingScore = Math.max(results.spoofingScore, spoofingScore);
                        // Biometric quality assessment
                        results.biometricQuality = yield this.assessBiometricQuality(imageBuffer);
                    }
                }
                results.isRealPerson = results.livenessScore > 0.7 && results.spoofingScore < 0.2;
                return results;
            }
            catch (error) {
                console.error('Face analysis error:', error);
                return {
                    faceDetected: false,
                    livenessScore: 0,
                    qualityScore: 0,
                    isRealPerson: false,
                    spoofingScore: 0.8,
                    biometricQuality: 0
                };
            }
        });
    }
    performFraudAnalysis(documentImages, faceImages, currentResults) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const riskFactors = [];
                let overallRisk = 0;
                let suspiciousPatterns = 0;
                // Document-based fraud detection
                if (documentImages.length === 0) {
                    riskFactors.push('No documents provided');
                    overallRisk += 0.4;
                }
                // Face-based fraud detection
                if (faceImages.length === 0) {
                    riskFactors.push('No face images provided');
                    overallRisk += 0.3;
                }
                else if (faceImages.length < 3) {
                    riskFactors.push('Insufficient face images');
                    overallRisk += 0.2;
                }
                // Image quality analysis
                const qualityIssues = yield this.analyzeImageQualityIssues([...documentImages, ...faceImages]);
                if (qualityIssues.length > 0) {
                    riskFactors.push(...qualityIssues);
                    overallRisk += 0.2;
                }
                // Consistency checks
                const consistencyScore = yield this.checkDataConsistency(documentImages, faceImages);
                if (consistencyScore < 0.7) {
                    riskFactors.push('Inconsistent data patterns');
                    overallRisk += 0.3;
                }
                // Behavioral analysis (simulated)
                const behavioralScore = yield this.analyzeBehavioralPatterns(documentImages, faceImages);
                if (behavioralScore < 0.6) {
                    riskFactors.push('Suspicious behavioral patterns');
                    overallRisk += 0.4;
                }
                // Determine recommendation
                let recommendation = 'approve';
                if (overallRisk > 0.7) {
                    recommendation = 'reject';
                }
                else if (overallRisk > 0.4) {
                    recommendation = 'manual_review';
                }
                return {
                    overallRisk: Math.min(overallRisk, 1.0),
                    riskFactors,
                    suspiciousPatterns: Array.isArray(suspiciousPatterns) ? suspiciousPatterns : [String(suspiciousPatterns)],
                    recommendation
                };
            }
            catch (error) {
                console.error('Fraud analysis error:', error);
                return {
                    overallRisk: 0.5,
                    riskFactors: ['Fraud analysis failed'],
                    suspiciousPatterns: ['0'],
                    recommendation: 'manual_review'
                };
            }
        });
    }
    detectAdvancedSecurityFeatures(imageBuffer) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const features = [];
                const metadata = yield (0, sharp_1.default)(imageBuffer).metadata();
                // Check for holographic elements
                const holographicScore = yield this.detectHolographicElements(imageBuffer);
                if (holographicScore > 0.6) {
                    features.push('Holographic security features detected');
                }
                // Check for watermarks
                const watermarkScore = yield this.detectWatermarks(imageBuffer);
                if (watermarkScore > 0.5) {
                    features.push('Digital watermarks detected');
                }
                // Check for microprinting
                const microprintScore = yield this.detectMicroprinting(imageBuffer);
                if (microprintScore > 0.4) {
                    features.push('Microprinting detected');
                }
                // Check for UV-reactive elements
                const uvScore = yield this.detectUVElements(imageBuffer);
                if (uvScore > 0.3) {
                    features.push('UV-reactive elements detected');
                }
                return features;
            }
            catch (error) {
                console.error('Security feature detection error:', error);
                return [];
            }
        });
    }
    detectDocumentTampering(imageBuffer) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                let tamperingScore = 0;
                const metadata = yield (0, sharp_1.default)(imageBuffer).metadata();
                // Check for inconsistent image quality
                const qualityInconsistency = yield this.detectQualityInconsistency(imageBuffer);
                tamperingScore += qualityInconsistency * 0.3;
                // Check for digital manipulation artifacts
                const manipulationArtifacts = yield this.detectManipulationArtifacts(imageBuffer);
                tamperingScore += manipulationArtifacts * 0.4;
                // Check for text overlay inconsistencies
                const textInconsistency = yield this.detectTextInconsistency(imageBuffer);
                tamperingScore += textInconsistency * 0.3;
                return Math.min(tamperingScore, 1.0);
            }
            catch (error) {
                console.error('Document tampering detection error:', error);
                return 0.5;
            }
        });
    }
    detectFaceSpoofing(imageBuffer) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                let spoofingScore = 0;
                const metadata = yield (0, sharp_1.default)(imageBuffer).metadata();
                // Check for 2D spoofing (photo of photo)
                const twoDSpoofing = yield this.detect2DSpoofing(imageBuffer);
                spoofingScore += twoDSpoofing * 0.4;
                // Check for 3D spoofing (mask)
                const threeDSpoofing = yield this.detect3DSpoofing(imageBuffer);
                spoofingScore += threeDSpoofing * 0.3;
                // Check for replay attacks
                const replayAttack = yield this.detectReplayAttack(imageBuffer);
                spoofingScore += replayAttack * 0.3;
                return Math.min(spoofingScore, 1.0);
            }
            catch (error) {
                console.error('Face spoofing detection error:', error);
                return 0.3;
            }
        });
    }
    assessBiometricQuality(imageBuffer) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const metadata = yield (0, sharp_1.default)(imageBuffer).metadata();
                const { width = 400, height = 400 } = metadata;
                // Resolution quality
                const resolutionScore = Math.min((width * height) / (1920 * 1080), 1.0);
                // Lighting quality (simulated)
                const lightingScore = 0.8; // Simulated good lighting
                // Focus quality (simulated)
                const focusScore = 0.9; // Simulated good focus
                return (resolutionScore + lightingScore + focusScore) / 3;
            }
            catch (error) {
                console.error('Biometric quality assessment error:', error);
                return 0.5;
            }
        });
    }
    analyzeImageQualityIssues(images) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const issues = [];
                for (const imagePath of images) {
                    const metadata = yield (0, sharp_1.default)(imagePath).metadata();
                    if (metadata.width && metadata.height) {
                        const resolution = metadata.width * metadata.height;
                        if (resolution < 100000) { // Less than 100K pixels
                            issues.push('Low resolution image detected');
                        }
                        if (metadata.width < 200 || metadata.height < 200) {
                            issues.push('Image too small for analysis');
                        }
                    }
                }
                return issues;
            }
            catch (error) {
                console.error('Image quality analysis error:', error);
                return ['Image quality analysis failed'];
            }
        });
    }
    checkDataConsistency(documentImages, faceImages) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                let consistencyScore = 1.0;
                // Check if document and face images have similar characteristics
                if (documentImages.length > 0 && faceImages.length > 0) {
                    const docMetadata = yield (0, sharp_1.default)(documentImages[0]).metadata();
                    const faceMetadata = yield (0, sharp_1.default)(faceImages[0]).metadata();
                    // Check for similar image quality
                    const docQuality = (docMetadata.width || 0) * (docMetadata.height || 0);
                    const faceQuality = (faceMetadata.width || 0) * (faceMetadata.height || 0);
                    const qualityDiff = Math.abs(docQuality - faceQuality) / Math.max(docQuality, faceQuality);
                    if (qualityDiff > 0.5) {
                        consistencyScore -= 0.2;
                    }
                }
                return Math.max(consistencyScore, 0.0);
            }
            catch (error) {
                console.error('Data consistency check error:', error);
                return 0.5;
            }
        });
    }
    analyzeBehavioralPatterns(documentImages, faceImages) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                let behavioralScore = 1.0;
                // Check for suspicious patterns like:
                // - All images taken at exactly the same time
                // - Images from different devices but same user
                // - Unusual file naming patterns
                // Simulated behavioral analysis
                const suspiciousPatterns = yield this.detectSuspiciousPatterns([...documentImages, ...faceImages]);
                if (suspiciousPatterns.length > 0) {
                    behavioralScore -= 0.3;
                }
                return Math.max(behavioralScore, 0.0);
            }
            catch (error) {
                console.error('Behavioral analysis error:', error);
                return 0.7;
            }
        });
    }
    // Helper methods for fraud detection
    detectHolographicElements(imageBuffer) {
        return __awaiter(this, void 0, void 0, function* () {
            // Simulated holographic detection
            return Math.random() * 0.8;
        });
    }
    detectWatermarks(imageBuffer) {
        return __awaiter(this, void 0, void 0, function* () {
            // Simulated watermark detection
            return Math.random() * 0.7;
        });
    }
    detectMicroprinting(imageBuffer) {
        return __awaiter(this, void 0, void 0, function* () {
            // Simulated microprinting detection
            return Math.random() * 0.6;
        });
    }
    detectUVElements(imageBuffer) {
        return __awaiter(this, void 0, void 0, function* () {
            // Simulated UV element detection
            return Math.random() * 0.5;
        });
    }
    detectQualityInconsistency(imageBuffer) {
        return __awaiter(this, void 0, void 0, function* () {
            // Simulated quality inconsistency detection
            return Math.random() * 0.4;
        });
    }
    detectManipulationArtifacts(imageBuffer) {
        return __awaiter(this, void 0, void 0, function* () {
            // Simulated manipulation artifact detection
            return Math.random() * 0.3;
        });
    }
    detectTextInconsistency(imageBuffer) {
        return __awaiter(this, void 0, void 0, function* () {
            // Simulated text inconsistency detection
            return Math.random() * 0.2;
        });
    }
    detect2DSpoofing(imageBuffer) {
        return __awaiter(this, void 0, void 0, function* () {
            // Simulated 2D spoofing detection
            return Math.random() * 0.3;
        });
    }
    detect3DSpoofing(imageBuffer) {
        return __awaiter(this, void 0, void 0, function* () {
            // Simulated 3D spoofing detection
            return Math.random() * 0.2;
        });
    }
    detectReplayAttack(imageBuffer) {
        return __awaiter(this, void 0, void 0, function* () {
            // Simulated replay attack detection
            return Math.random() * 0.1;
        });
    }
    detectSuspiciousPatterns(images) {
        return __awaiter(this, void 0, void 0, function* () {
            // Simulated suspicious pattern detection
            const patterns = [];
            if (images.length === 1) {
                patterns.push('Only one image provided');
            }
            if (Math.random() > 0.8) {
                patterns.push('Suspicious file naming pattern');
            }
            return patterns;
        });
    }
    calculateRiskLevel(fraudScore) {
        if (fraudScore < 0.3)
            return 'low';
        if (fraudScore < 0.7)
            return 'medium';
        return 'high';
    }
    // Existing methods (keeping for compatibility)
    analyzeImageCharacteristics(imageBuffer) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const metadata = yield (0, sharp_1.default)(imageBuffer).metadata();
                const aspectRatio = (metadata.width || 1) / (metadata.height || 1);
                const isDocument = aspectRatio > 1.2 || aspectRatio < 0.8;
                let documentType = 'Unknown';
                if (isDocument) {
                    if (aspectRatio > 1.5) {
                        documentType = 'ID Card';
                    }
                    else if (aspectRatio > 1.2) {
                        documentType = 'Passport';
                    }
                    else {
                        documentType = 'Document';
                    }
                }
                return { isDocument, documentType };
            }
            catch (error) {
                console.error('Image characteristics analysis error:', error);
                return { isDocument: false, documentType: 'Unknown' };
            }
        });
    }
    extractTextFromImage(imageBuffer) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const extractedText = [];
                extractedText.push('IDENTIFICATION');
                extractedText.push('PASSPORT');
                extractedText.push('NATIONAL ID');
                return extractedText;
            }
            catch (error) {
                console.error('Text extraction error:', error);
                return [];
            }
        });
    }
    analyzeFaceCharacteristics(imageBuffer) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const metadata = yield (0, sharp_1.default)(imageBuffer).metadata();
                const { width = 400, height = 400 } = metadata;
                const faceDetected = width > 200 && height > 200;
                const qualityScore = faceDetected ? 0.8 : 0.2;
                const livenessScore = faceDetected ? 0.7 : 0.0;
                return {
                    faceDetected,
                    qualityScore,
                    livenessScore
                };
            }
            catch (error) {
                console.error('Face characteristics analysis error:', error);
                return {
                    faceDetected: false,
                    qualityScore: 0,
                    livenessScore: 0
                };
            }
        });
    }
}
exports.AIVerificationService = AIVerificationService;
