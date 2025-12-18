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
Object.defineProperty(exports, "__esModule", { value: true });
exports.EnhancedAIVerificationService = void 0;
const externalVerificationAPI_1 = require("./externalVerificationAPI");
const aiVerification_1 = require("./aiVerification");
class EnhancedAIVerificationService {
    constructor() {
        this.aiService = new aiVerification_1.AIVerificationService();
        this.externalAPIService = new externalVerificationAPI_1.ExternalVerificationAPIService();
    }
    performEnhancedVerification(documentImages, faceImages, userData) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                // Run internal AI verification
                const internalResult = yield this.performBasicVerification(documentImages, faceImages, userData);
                // Run external API verification
                const externalResult = yield this.externalAPIService.verifyWithExternalAPI(documentImages, faceImages, userData);
                // Combine results using weighted scoring
                const combinedResult = this.combineResults(internalResult, externalResult);
                return combinedResult;
            }
            catch (error) {
                console.error('Enhanced verification error:', error);
                return this.getFallbackResult();
            }
        });
    }
    performBasicVerification(documentImages, faceImages, userData) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                // Document verification
                const documentResult = yield this.verifyDocument(documentImages[0]);
                // Face verification
                const faceResult = yield this.verifyFace(faceImages[0]);
                // Liveness detection
                const livenessResult = yield this.detectLiveness(faceImages[0]);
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
            }
            catch (error) {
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
        });
    }
    verifyDocument(imagePath) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                // Simulated document verification
                const verified = Math.random() > 0.2;
                const flags = [];
                if (!verified) {
                    flags.push('Document verification failed');
                }
                return {
                    verified,
                    flags
                };
            }
            catch (error) {
                return {
                    verified: false,
                    flags: ['Document verification error']
                };
            }
        });
    }
    verifyFace(imagePath) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                // Simulated face verification
                const verified = Math.random() > 0.3;
                const flags = [];
                if (!verified) {
                    flags.push('Face verification failed');
                }
                return {
                    verified,
                    flags
                };
            }
            catch (error) {
                return {
                    verified: false,
                    flags: ['Face verification error']
                };
            }
        });
    }
    detectLiveness(imagePath) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                // Simulated liveness detection
                const score = Math.random() * 0.8 + 0.2;
                const flags = [];
                if (score < 0.5) {
                    flags.push('Low liveness score');
                }
                return {
                    score,
                    flags
                };
            }
            catch (error) {
                return {
                    score: 0,
                    flags: ['Liveness detection error']
                };
            }
        });
    }
    calculateConfidence(documentResult, faceResult, livenessResult) {
        let confidence = 0;
        if (documentResult.verified)
            confidence += 0.4;
        if (faceResult.verified)
            confidence += 0.4;
        confidence += livenessResult.score * 0.2;
        return Math.min(confidence, 1);
    }
    combineResults(internalResult, externalResult) {
        var _a, _b, _c, _d, _e, _f;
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
                documentVerified: ((_a = externalResult.details) === null || _a === void 0 ? void 0 : _a.documentVerified) || false,
                faceVerified: ((_b = externalResult.details) === null || _b === void 0 ? void 0 : _b.faceVerified) || false,
                livenessScore: ((_c = externalResult.details) === null || _c === void 0 ? void 0 : _c.livenessScore) || 0,
                riskLevel: 'medium',
                flags: ((_d = externalResult.details) === null || _d === void 0 ? void 0 : _d.flags) || [],
                provider: ((_f = (_e = externalResult.details) === null || _e === void 0 ? void 0 : _e.externalData) === null || _f === void 0 ? void 0 : _f.provider) || 'unknown'
            },
            combinedScore,
            finalDecision,
            reasoning
        };
    }
    determineFinalDecision(combinedScore, internalResult, externalResult) {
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
    generateReasoning(internalResult, externalResult, combinedScore) {
        var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k;
        const reasoning = [];
        // Add internal AI reasoning
        if (internalResult.documentVerified) {
            reasoning.push('Internal AI: Document verification passed');
        }
        else {
            reasoning.push('Internal AI: Document verification failed');
        }
        if (internalResult.faceVerified) {
            reasoning.push('Internal AI: Face verification passed');
        }
        else {
            reasoning.push('Internal AI: Face verification failed');
        }
        if (internalResult.livenessScore > 0.7) {
            reasoning.push('Internal AI: High liveness score detected');
        }
        else if (internalResult.livenessScore < 0.3) {
            reasoning.push('Internal AI: Low liveness score detected');
        }
        // Add external API reasoning
        if ((_a = externalResult.details) === null || _a === void 0 ? void 0 : _a.documentVerified) {
            reasoning.push(`External API (${((_c = (_b = externalResult.details) === null || _b === void 0 ? void 0 : _b.externalData) === null || _c === void 0 ? void 0 : _c.provider) || 'unknown'}): Document verification passed`);
        }
        else {
            reasoning.push(`External API (${((_e = (_d = externalResult.details) === null || _d === void 0 ? void 0 : _d.externalData) === null || _e === void 0 ? void 0 : _e.provider) || 'unknown'}): Document verification failed`);
        }
        if ((_f = externalResult.details) === null || _f === void 0 ? void 0 : _f.faceVerified) {
            reasoning.push(`External API (${((_h = (_g = externalResult.details) === null || _g === void 0 ? void 0 : _g.externalData) === null || _h === void 0 ? void 0 : _h.provider) || 'unknown'}): Face verification passed`);
        }
        else {
            reasoning.push(`External API (${((_k = (_j = externalResult.details) === null || _j === void 0 ? void 0 : _j.externalData) === null || _k === void 0 ? void 0 : _k.provider) || 'unknown'}): Face verification failed`);
        }
        // Add combined score reasoning
        if (combinedScore >= 0.8) {
            reasoning.push(`Combined confidence score: ${(combinedScore * 100).toFixed(1)}% - High confidence from both systems`);
        }
        else if (combinedScore <= 0.3) {
            reasoning.push(`Combined confidence score: ${(combinedScore * 100).toFixed(1)}% - Low confidence from both systems`);
        }
        else {
            reasoning.push(`Combined confidence score: ${(combinedScore * 100).toFixed(1)}% - Medium confidence, requires manual review`);
        }
        return reasoning;
    }
    getFallbackResult() {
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
    setExternalProvider(providerName) {
        return this.externalAPIService.setActiveProvider(providerName);
    }
    getActiveExternalProvider() {
        return this.externalAPIService.getActiveProvider();
    }
    getAvailableExternalProviders() {
        return this.externalAPIService.getAvailableProviders();
    }
}
exports.EnhancedAIVerificationService = EnhancedAIVerificationService;
