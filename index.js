// Configuration
const BACKEND_URL = 'http://localhost:5000';

class ReadmissionPredictor {
    constructor() {
        this.form = document.getElementById('predictionForm');
        this.resultsDiv = document.getElementById('results');
        this.interpretationDiv = document.getElementById('interpretation');
        this.interpretationContent = document.getElementById('interpretationContent');
        this.connectionStatus = document.getElementById('connectionStatus');
        this.statusMessage = document.getElementById('statusMessage');
        this.submitText = document.getElementById('submitText');
        this.loadingSpinner = document.getElementById('loadingSpinner');
        this.chart = null;
        
        this.initializeEventListeners();
        this.checkBackendConnection();
    }

    initializeEventListeners() {
        this.form.addEventListener('submit', (e) => {
            e.preventDefault();
            this.predict();
        });
    }

    async checkBackendConnection() {
        this.showConnectionStatus('Checking backend connection...', 'yellow');
        
        try {
            const response = await fetch(`${BACKEND_URL}/health`, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json',
                }
            });

            if (response.ok) {
                const data = await response.json();
                if (data.model_loaded && data.scaler_loaded) {
                    this.showConnectionStatus('Backend connected and model loaded successfully!', 'green');
                } else {
                    this.showConnectionStatus('Backend connected but model not fully loaded', 'yellow');
                }
            } else {
                this.showConnectionStatus('Backend connection failed', 'red');
            }
        } catch (error) {
            this.showConnectionStatus(`Cannot connect to backend: ${error.message}`, 'red');
            console.error('Backend connection error:', error);
        }
    }

    async predict() {
        this.setLoading(true);
        
        const formData = new FormData(this.form);
        const data = {};
        
        // Collect all form data
        for (const [key, value] of formData.entries()) {
            data[key] = parseFloat(value) || value;
        }

        try {
            const response = await fetch(`${BACKEND_URL}/predict`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(data)
            });

            const result = await response.json();

            if (response.ok) {
                this.displayResults(result);
                this.displayInterpretation(result);
                this.createContributionsChart(result.feature_contributions);
                this.showConnectionStatus('Prediction successful!', 'green');
            } else {
                this.displayError(result.error);
                this.showConnectionStatus('Prediction failed', 'red');
            }
        } catch (error) {
            this.displayError('Network error: ' + error.message);
            this.showConnectionStatus('Network error - check backend connection', 'red');
        } finally {
            this.setLoading(false);
        }
    }

    displayResults(result) {
        const riskColorClass = this.getRiskColorClass(result.risk_level);
        
        this.resultsDiv.innerHTML = `
            <div class="text-center">
                <div class="inline-block p-6 rounded-lg ${riskColorClass} mb-4 border-2">
                    <div class="text-4xl font-bold mb-2">${result.risk_score}%</div>
                    <div class="text-xl font-semibold">${result.risk_level} Risk</div>
                </div>
                
                <div class="space-y-4 text-left">
                    <div class="p-4 bg-gray-50 rounded-lg">
                        <h3 class="font-semibold text-gray-800 mb-2">Clinical Recommendation</h3>
                        <p class="text-gray-700">${result.recommendation}</p>
                    </div>
                    
                    <div class="grid grid-cols-2 gap-4">
                        <div class="p-3 bg-blue-50 rounded-lg text-center border border-blue-200">
                            <div class="text-sm text-blue-600 font-medium">Probability</div>
                            <div class="text-xl font-bold text-blue-800">${(result.probability * 100).toFixed(1)}%</div>
                        </div>
                        <div class="p-3 bg-green-50 rounded-lg text-center border border-green-200">
                            <div class="text-sm text-green-600 font-medium">Prediction</div>
                            <div class="text-xl font-bold text-green-800">${result.prediction === 1 ? 'High Risk' : 'Low Risk'}</div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    displayInterpretation(result) {
        if (result.interpretation) {
            this.interpretationContent.textContent = result.interpretation;
            this.interpretationDiv.classList.remove('hidden');
        } else {
            this.interpretationDiv.classList.add('hidden');
        }
    }

    createContributionsChart(contributions) {
        const ctx = document.getElementById('contributionsChart').getContext('2d');
        
        // Destroy existing chart if it exists
        if (this.chart) {
            this.chart.destroy();
        }

        // Prepare data for chart
        const labels = [];
        const data = [];
        const colors = [];

        Object.entries(contributions).forEach(([feature, info]) => {
            labels.push(info.description);
            data.push(info.contribution);
            colors.push(info.contribution > 0 ? '#ef4444' : '#10b981'); // Red for positive, green for negative
        });

        this.chart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Feature Contribution to Risk',
                    data: data,
                    backgroundColor: colors,
                    borderColor: colors.map(color => color.replace('0.8', '1')),
                    borderWidth: 1
                }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return `Contribution: ${context.raw.toFixed(3)}`;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        title: {
                            display: true,
                            text: 'Contribution to Prediction Score'
                        },
                        grid: {
                            color: 'rgba(0, 0, 0, 0.1)'
                        }
                    },
                    y: {
                        grid: {
                            color: 'rgba(0, 0, 0, 0.1)'
                        }
                    }
                }
            }
        });
    }

    getRiskColorClass(riskLevel) {
        switch (riskLevel.toLowerCase()) {
            case 'low':
                return 'risk-low';
            case 'medium':
                return 'risk-medium';
            case 'high':
                return 'risk-high';
            default:
                return 'bg-gray-100 text-gray-800';
        }
    }

    showConnectionStatus(message, type) {
        this.connectionStatus.classList.remove('hidden');
        
        // Remove existing color classes
        this.connectionStatus.classList.remove('bg-green-50', 'border-green-200', 'bg-yellow-50', 'border-yellow-200', 'bg-red-50', 'border-red-200');
        this.statusMessage.classList.remove('text-green-800', 'text-yellow-800', 'text-red-800');
        
        // Add new color classes
        if (type === 'green') {
            this.connectionStatus.classList.add('bg-green-50', 'border-green-200');
            this.statusMessage.classList.add('text-green-800');
        } else if (type === 'yellow') {
            this.connectionStatus.classList.add('bg-yellow-50', 'border-yellow-200');
            this.statusMessage.classList.add('text-yellow-800');
        } else if (type === 'red') {
            this.connectionStatus.classList.add('bg-red-50', 'border-red-200');
            this.statusMessage.classList.add('text-red-800');
        }
        
        this.statusMessage.textContent = message;
    }

    setLoading(loading) {
        if (loading) {
            this.submitText.textContent = 'Predicting...';
            this.loadingSpinner.classList.remove('hidden');
            this.form.querySelector('button').disabled = true;
        } else {
            this.submitText.textContent = 'Predict Readmission Risk';
            this.loadingSpinner.classList.add('hidden');
            this.form.querySelector('button').disabled = false;
        }
    }

    displayError(error) {
        this.resultsDiv.innerHTML = `
            <div class="p-4 bg-red-50 border border-red-200 rounded-lg">
                <div class="flex items-center">
                    <svg class="w-5 h-5 text-red-500 mr-2" fill="currentColor" viewBox="0 0 20 20">
                        <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clip-rule="evenodd"/>
                    </svg>
                    <div class="text-red-800 font-semibold">Error</div>
                </div>
                <div class="text-red-600 mt-2">${error}</div>
            </div>
        `;
        this.interpretationDiv.classList.add('hidden');
    }
}

// Initialize the application when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new ReadmissionPredictor();
});