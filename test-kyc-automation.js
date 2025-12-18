const axios = require('axios');
const fs = require('fs');
const path = require('path');

// Test configuration
const BASE_URL = 'http://localhost:5000';
const TEST_USER = {
  email: 'test@example.com',
  password: 'testpassword123',
  firstName: 'John',
  lastName: 'Doe'
};

// Sample test data
const TEST_KYC_DATA = {
  country: 'United States',
  idType: 'Passport',
  // We'll create sample image files for testing
};

class KYCAutomationTester {
  constructor() {
    this.authToken = null;
    this.testResults = [];
  }

  async log(message, type = 'INFO') {
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] [${type}] ${message}`);
    this.testResults.push({ timestamp, type, message });
  }

  async createTestImages() {
    try {
      // Create uploads directory if it doesn't exist
      const uploadsDir = path.join(__dirname, 'uploads', 'kyc');
      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
      }

      // Create sample image files for testing
      const sampleImageData = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
      
      const testFiles = [
        'id-front-test.jpg',
        'id-back-test.jpg',
        'face-1-test.jpg',
        'face-2-test.jpg',
        'face-3-test.jpg'
      ];

      for (const filename of testFiles) {
        const filePath = path.join(uploadsDir, filename);
        fs.writeFileSync(filePath, sampleImageData);
      }

      await this.log('Test images created successfully');
      return testFiles;
    } catch (error) {
      await this.log(`Error creating test images: ${error.message}`, 'ERROR');
      throw error;
    }
  }

  async registerTestUser() {
    try {
      await this.log('Registering test user...');
      
      const response = await axios.post(`${BASE_URL}/auth/register`, {
        firstName: TEST_USER.firstName,
        lastName: TEST_USER.lastName,
        email: TEST_USER.email,
        password: TEST_USER.password
      });

      await this.log('Test user registered successfully');
      return response.data;
    } catch (error) {
      if (error.response?.status === 400 && error.response?.data?.error === 'User already exists') {
        await this.log('Test user already exists, proceeding with login');
        return await this.loginTestUser();
      }
      await this.log(`Error registering test user: ${error.message}`, 'ERROR');
      throw error;
    }
  }

  async loginTestUser() {
    try {
      await this.log('Logging in test user...');
      
      const response = await axios.post(`${BASE_URL}/auth/login`, {
        email: TEST_USER.email,
        password: TEST_USER.password
      });

      this.authToken = response.data.token;
      await this.log('Test user logged in successfully');
      return response.data;
    } catch (error) {
      await this.log(`Error logging in test user: ${error.message}`, 'ERROR');
      throw error;
    }
  }

  async submitKYCApplication(testFiles) {
    try {
      await this.log('Submitting KYC application...');
      
      // Create form data with test files
      const FormData = require('form-data');
      const form = new FormData();
      
      form.append('country', TEST_KYC_DATA.country);
      form.append('idType', TEST_KYC_DATA.idType);
      
      // Add test files
      const uploadsDir = path.join(__dirname, 'uploads', 'kyc');
      form.append('idFront', fs.createReadStream(path.join(uploadsDir, testFiles[0])));
      form.append('idBack', fs.createReadStream(path.join(uploadsDir, testFiles[1])));
      
      for (let i = 2; i < testFiles.length; i++) {
        form.append('faceImages', fs.createReadStream(path.join(uploadsDir, testFiles[i])));
      }

      const response = await axios.post(`${BASE_URL}/kyc/submit`, form, {
        headers: {
          ...form.getHeaders(),
          'Authorization': `Bearer ${this.authToken}`
        }
      });

      await this.log('KYC application submitted successfully');
      await this.log(`Response: ${JSON.stringify(response.data, null, 2)}`);
      
      return response.data;
    } catch (error) {
      await this.log(`Error submitting KYC application: ${error.message}`, 'ERROR');
      if (error.response?.data) {
        await this.log(`Server response: ${JSON.stringify(error.response.data)}`, 'ERROR');
      }
      throw error;
    }
  }

  async checkKYCStatus() {
    try {
      await this.log('Checking KYC status...');
      
      const response = await axios.get(`${BASE_URL}/kyc/status`, {
        headers: {
          'Authorization': `Bearer ${this.authToken}`
        }
      });

      await this.log(`KYC Status: ${JSON.stringify(response.data, null, 2)}`);
      return response.data;
    } catch (error) {
      await this.log(`Error checking KYC status: ${error.message}`, 'ERROR');
      throw error;
    }
  }

  async testAdminEndpoints() {
    try {
      await this.log('Testing admin endpoints...');
      
      // Test getting all KYC applications
      const response = await axios.get(`${BASE_URL}/admin/kyc`, {
        headers: {
          'Authorization': `Bearer ${this.authToken}`
        }
      });

      await this.log(`Admin KYC list: ${JSON.stringify(response.data, null, 2)}`);
      return response.data;
    } catch (error) {
      await this.log(`Error testing admin endpoints: ${error.message}`, 'ERROR');
      throw error;
    }
  }

  async runAutomationTests() {
    try {
      await this.log('=== Starting KYC Automation Tests ===');
      
      // Step 1: Create test images
      const testFiles = await this.createTestImages();
      
      // Step 2: Register/Login test user
      await this.registerTestUser();
      
      // Step 3: Submit KYC application
      const kycResult = await this.submitKYCApplication(testFiles);
      
      // Step 4: Check KYC status
      await new Promise(resolve => setTimeout(resolve, 2000)); // Wait for processing
      const statusResult = await this.checkKYCStatus();
      
      // Step 5: Test admin endpoints
      await this.testAdminEndpoints();
      
      // Step 6: Analyze results
      await this.analyzeTestResults(kycResult, statusResult);
      
      await this.log('=== KYC Automation Tests Completed ===');
      
    } catch (error) {
      await this.log(`Test failed: ${error.message}`, 'ERROR');
      throw error;
    }
  }

  async analyzeTestResults(kycResult, statusResult) {
    await this.log('=== Test Results Analysis ===');
    
    // Check if KYC was processed
    if (kycResult.kyc) {
      await this.log(`✅ KYC Application ID: ${kycResult.kyc.id}`);
      await this.log(`✅ Status: ${kycResult.kyc.status}`);
      await this.log(`✅ Verification Score: ${kycResult.kyc.verificationScore}%`);
      
      if (kycResult.kyc.reasons) {
        await this.log(`✅ AI Analysis Reasons: ${kycResult.kyc.reasons.join(', ')}`);
      }
    }
    
    // Check if status endpoint works
    if (statusResult.status) {
      await this.log(`✅ Status Endpoint Working: ${statusResult.status}`);
    }
    
    // Determine test success
    const isSuccess = kycResult.kyc && 
                     (kycResult.kyc.status === 'verified' || kycResult.kyc.status === 'failed') &&
                     kycResult.kyc.verificationScore !== undefined;
    
    if (isSuccess) {
      await this.log('🎉 AUTOMATION TEST PASSED: KYC system is working correctly!', 'SUCCESS');
    } else {
      await this.log('❌ AUTOMATION TEST FAILED: KYC system has issues', 'ERROR');
    }
  }

  async generateTestReport() {
    const report = {
      timestamp: new Date().toISOString(),
      totalTests: this.testResults.length,
      successCount: this.testResults.filter(r => r.type === 'SUCCESS').length,
      errorCount: this.testResults.filter(r => r.type === 'ERROR').length,
      results: this.testResults
    };
    
    const reportPath = path.join(__dirname, 'kyc-test-report.json');
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    
    await this.log(`Test report saved to: ${reportPath}`);
    return report;
  }
}

// Run the tests
async function runTests() {
  const tester = new KYCAutomationTester();
  
  try {
    await tester.runAutomationTests();
    await tester.generateTestReport();
  } catch (error) {
    console.error('Test execution failed:', error);
    process.exit(1);
  }
}

// Export for use in other scripts
module.exports = { KYCAutomationTester, runTests };

// Run if this file is executed directly
if (require.main === module) {
  runTests();
} 