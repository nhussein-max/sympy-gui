/**
 * API communication module for SymPy Equation GUI
 */

const API_BASE_URL = 'http://localhost:8000';

class ApiClient {
    constructor(baseUrl = API_BASE_URL) {
        this.baseUrl = baseUrl;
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

    // Function operations
    async defineFunction(name, arguments, expression) {
        return this.makeRequest('/api/functions/define', 'POST', {
            name,
            arguments,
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
            return response.version === '1.0.0';
        } catch (error) {
            console.error('API connection test failed:', error);
            return false;
        }
    }
}

// Global API client instance
const api = new ApiClient();
