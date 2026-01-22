/**
 * API communication module for SymPy Equation GUI
 */

const API_BASE_URL = 'http://localhost:8000';

class ApiClient {
    constructor(baseUrl = API_BASE_URL) {
        this.baseUrl = baseUrl;
        this.isConnected = false;
        this.connectionRetries = 0;
        this.maxRetries = 5;
        this.retryDelay = 2000; // Start with 2 seconds
    }

    async makeRequest(endpoint, method = 'GET', data = null) {
        const url = `${this.baseUrl}${endpoint}`;
        const config = {
            method,
            headers: {
                'Content-Type': 'application/json',
            },
        };

        if (data) {
            config.body = JSON.stringify(data);
        }

        try {
            const response = await fetch(url, config);
            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.error || `HTTP ${response.status}: ${response.statusText}`);
            }

            // Mark as connected on successful request
            this.isConnected = true;
            this.connectionRetries = 0;

            return result;
        } catch (error) {
            console.error(`API request failed: ${endpoint}`, error);
            throw error;
        }
    }

    // Equation operations
    async convertEquation(equation) {
        return this.makeRequest('/api/equations/convert', 'POST', { equation });
    }

    async evaluateEquation(equation, variables = {}) {
        return this.makeRequest('/api/equations/evaluate', 'POST', { equation, variables });
    }

    async simplifyEquation(equation) {
        return this.makeRequest('/api/equations/simplify', 'POST', { equation });
    }

    async validateEquation(equation) {
        return this.makeRequest('/api/equations/validate', 'POST', { equation });
    }

    async solveEquation(equation, solveFor = null, substitutions = null) {
        const payload = { equation };
        // solveFor should be an array of variable names
        if (solveFor && solveFor.length > 0) {
            payload.solve_for = Array.isArray(solveFor) ? solveFor : [solveFor];
        }
        if (substitutions && Object.keys(substitutions).length > 0) {
            payload.substitutions = substitutions;
        }
        return this.makeRequest('/api/equations/solve', 'POST', payload);
    }

    // Function operations
    async defineFunction(name, arguments_, expression) {
        return this.makeRequest('/api/functions/define', 'POST', {
            name,
            arguments: arguments_,
            expression
        });
    }

    async listFunctions() {
        return this.makeRequest('/api/functions/list');
    }

    async deleteFunction(name) {
        return this.makeRequest(`/api/functions/${name}`, 'DELETE');
    }

    // Utility methods
    async testConnection() {
        try {
            const response = await this.makeRequest('/');
            const connected = response.version === '1.0.0';
            this.isConnected = connected;
            return connected;
        } catch (error) {
            console.error('API connection test failed:', error);
            this.isConnected = false;
            return false;
        }
    }

    /**
     * Test connection with automatic retries
     * @param {function} onSuccess - Callback when connection succeeds
     * @param {function} onFail - Callback when all retries fail
     * @param {function} onRetry - Callback for each retry attempt
     */
    async testConnectionWithRetry(onSuccess, onFail, onRetry) {
        this.connectionRetries = 0;
        
        const attemptConnection = async () => {
            this.connectionRetries++;
            
            try {
                const connected = await this.testConnection();
                
                if (connected) {
                    this.isConnected = true;
                    if (onSuccess) onSuccess();
                    return true;
                } else {
                    throw new Error('Connection test returned false');
                }
            } catch (error) {
                if (this.connectionRetries < this.maxRetries) {
                    // Calculate delay with exponential backoff
                    const delay = this.retryDelay * Math.pow(1.5, this.connectionRetries - 1);
                    
                    if (onRetry) {
                        onRetry(this.connectionRetries, this.maxRetries, delay);
                    }
                    
                    // Wait and retry
                    await new Promise(resolve => setTimeout(resolve, delay));
                    return attemptConnection();
                } else {
                    // All retries exhausted
                    this.isConnected = false;
                    if (onFail) onFail(error);
                    return false;
                }
            }
        };
        
        return attemptConnection();
    }

    /**
     * Check if currently connected
     */
    getConnectionStatus() {
        return this.isConnected;
    }
}

// Global API client instance
const api = new ApiClient();
