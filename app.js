class QRCSVValidator {
    constructor() {
        this.csvData = [];
        this.csvHeaders = [];
        this.scanHistory = [];
        this.html5QrCode = null;
        this.isScanning = false;
        
        // Sample data for demonstration
        this.sampleCSVData = [
            ["John Smith", "john@email.com", "9876543210", "TK001", "active"],
            ["Sarah Johnson", "sarah@email.com", "9876543211", "TK002", "active"],
            ["Mike Brown", "mike@email.com", "9876543212", "TK003", "pending"],
            ["Anna Davis", "anna@email.com", "9876543213", "TK004", "active"],
            ["Tom Wilson", "tom@email.com", "9876543214", "TK005", "inactive"]
        ];
        this.sampleHeaders = ["name", "email", "mobile", "ticket_id", "status"];
        
        this.initializeApp();
    }

    initializeApp() {
        this.bindEvents();
        this.updateAppStatus('Ready to upload CSV file');
        this.loadSampleData(); // Load sample data for demonstration
    }

    loadSampleData() {
        this.csvData = this.sampleCSVData;
        this.csvHeaders = this.sampleHeaders;
        this.displayCSVData();
        this.updateCSVStatus(`Sample data loaded: ${this.csvData.length} records`, 'success');
        this.updateAppStatus('Sample CSV data loaded - Ready to scan');
    }

    bindEvents() {
        // CSV upload
        document.getElementById('csvFile').addEventListener('change', (e) => this.handleCSVUpload(e));
        
        // Scanner controls
        document.getElementById('startScannerBtn').addEventListener('click', () => this.startScanner());
        document.getElementById('stopScannerBtn').addEventListener('click', () => this.stopScanner());
        
        // Control buttons
        document.getElementById('resetBtn').addEventListener('click', () => this.resetAll());
        document.getElementById('clearHistoryBtn').addEventListener('click', () => this.clearHistory());
        document.getElementById('downloadHistoryBtn').addEventListener('click', () => this.downloadHistory());
        
        // Modal close
        document.getElementById('closeErrorBtn').addEventListener('click', () => this.hideModal('errorModal'));
    }

    async handleCSVUpload(event) {
        const file = event.target.files[0];
        if (!file) return;

        if (file.type !== 'text/csv' && !file.name.endsWith('.csv')) {
            this.showError('Please select a valid CSV file');
            return;
        }

        this.showLoading(true);
        
        try {
            const text = await this.readFileAsText(file);
            const result = Papa.parse(text, {
                header: false,
                skipEmptyLines: true,
                dynamicTyping: false
            });

            if (result.errors.length > 0) {
                throw new Error('CSV parsing error: ' + result.errors[0].message);
            }

            if (result.data.length < 2) {
                throw new Error('CSV file must contain at least a header row and one data row');
            }

            this.csvHeaders = result.data[0];
            this.csvData = result.data.slice(1);
            
            this.displayCSVData();
            this.updateCSVStatus(`Successfully loaded: ${this.csvData.length} records`, 'success');
            this.updateAppStatus(`CSV loaded with ${this.csvData.length} records - Ready to scan`);
            
        } catch (error) {
            this.updateCSVStatus(`Error: ${error.message}`, 'error');
            this.showError(error.message);
        } finally {
            this.showLoading(false);
        }
    }

    readFileAsText(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.onerror = (e) => reject(new Error('File reading error'));
            reader.readAsText(file);
        });
    }

    displayCSVData() {
        const preview = document.getElementById('csvPreview');
        
        if (this.csvData.length === 0) {
            preview.classList.add('hidden');
            return;
        }

        const table = document.createElement('table');
        table.className = 'csv-table';
        
        // Create header
        const thead = document.createElement('thead');
        const headerRow = document.createElement('tr');
        this.csvHeaders.forEach(header => {
            const th = document.createElement('th');
            th.textContent = header;
            headerRow.appendChild(th);
        });
        thead.appendChild(headerRow);
        table.appendChild(thead);
        
        // Create body with limited rows for preview
        const tbody = document.createElement('tbody');
        const displayRows = Math.min(this.csvData.length, 10);
        
        for (let i = 0; i < displayRows; i++) {
            const row = document.createElement('tr');
            this.csvData[i].forEach(cell => {
                const td = document.createElement('td');
                td.textContent = cell || '';
                row.appendChild(td);
            });
            tbody.appendChild(row);
        }
        table.appendChild(tbody);
        
        preview.innerHTML = '';
        preview.appendChild(table);
        
        if (this.csvData.length > 10) {
            const moreInfo = document.createElement('p');
            moreInfo.className = 'text-secondary text-center';
            moreInfo.textContent = `... and ${this.csvData.length - 10} more records`;
            preview.appendChild(moreInfo);
        }
        
        preview.classList.remove('hidden');
    }

    async startScanner() {
        if (this.csvData.length === 0) {
            this.showError('Please upload a CSV file first');
            return;
        }

        try {
            this.showLoading(true);
            this.updateScannerStatus('Starting camera...', 'info');
            
            this.html5QrCode = new Html5Qrcode("qr-reader");
            
            const config = {
                fps: 10,
                qrbox: { width: 250, height: 250 },
                aspectRatio: 1.0
            };

            await this.html5QrCode.start(
                { facingMode: "environment" },
                config,
                (qrCodeMessage) => this.onScanSuccess(qrCodeMessage),
                (errorMessage) => {
                    // Silent error handling for continuous scanning
                }
            );

            this.isScanning = true;
            document.getElementById('startScannerBtn').classList.add('hidden');
            document.getElementById('stopScannerBtn').classList.remove('hidden');
            this.updateScannerStatus('Scanner active - Point camera at QR code', 'success');
            this.updateAppStatus('Scanner active - Ready to scan QR codes');
            
        } catch (error) {
            this.updateScannerStatus('Camera access failed', 'error');
            this.showError('Camera access denied or not available. Please check permissions.');
        } finally {
            this.showLoading(false);
        }
    }

    async stopScanner() {
        if (this.html5QrCode && this.isScanning) {
            try {
                await this.html5QrCode.stop();
                this.html5QrCode.clear();
                this.html5QrCode = null;
                this.isScanning = false;
                
                document.getElementById('startScannerBtn').classList.remove('hidden');
                document.getElementById('stopScannerBtn').classList.add('hidden');
                this.updateScannerStatus('Scanner stopped', 'info');
                this.updateAppStatus('Scanner stopped - Ready to restart');
            } catch (error) {
                console.error('Error stopping scanner:', error);
            }
        }
    }

    onScanSuccess(qrCodeMessage) {
        const validationResult = this.validateQRCode(qrCodeMessage);
        this.displayValidationResult(validationResult);
        this.addToHistory(validationResult);
        
        // Brief pause before next scan
        if (this.html5QrCode && this.isScanning) {
            setTimeout(() => {
                this.updateScannerStatus('Scanner active - Point camera at QR code', 'success');
            }, 1000);
        }
    }

    validateQRCode(qrData) {
        const timestamp = new Date();
        
        // Check for duplicate
        const isDuplicate = this.scanHistory.some(item => item.qrData === qrData);
        
        if (isDuplicate) {
            return {
                qrData,
                timestamp,
                status: 'duplicate',
                message: 'QR code already scanned',
                matchedRecord: null,
                matchType: null
            };
        }

        // Try different matching algorithms
        const matchingMethods = [
            { name: 'exact', func: this.exactMatch },
            { name: 'ticketId', func: this.ticketIdMatch },
            { name: 'email', func: this.emailMatch },
            { name: 'phone', func: this.phoneMatch },
            { name: 'caseInsensitive', func: this.caseInsensitiveMatch },
            { name: 'partial', func: this.partialMatch },
            { name: 'fuzzy', func: this.fuzzyMatch }
        ];

        for (const method of matchingMethods) {
            const match = method.func.call(this, qrData);
            if (match) {
                return {
                    qrData,
                    timestamp,
                    status: 'valid',
                    message: 'Valid QR code - Record found',
                    matchedRecord: match.record,
                    matchType: method.name,
                    matchField: match.field,
                    confidence: match.confidence || 100
                };
            }
        }

        return {
            qrData,
            timestamp,
            status: 'invalid',
            message: 'No matching record found',
            matchedRecord: null,
            matchType: null
        };
    }

    exactMatch(qrData) {
        for (let i = 0; i < this.csvData.length; i++) {
            for (let j = 0; j < this.csvData[i].length; j++) {
                if (this.csvData[i][j] === qrData) {
                    return {
                        record: this.csvData[i],
                        field: this.csvHeaders[j]
                    };
                }
            }
        }
        return null;
    }

    caseInsensitiveMatch(qrData) {
        const lowerQR = qrData.toLowerCase();
        for (let i = 0; i < this.csvData.length; i++) {
            for (let j = 0; j < this.csvData[i].length; j++) {
                if (this.csvData[i][j].toLowerCase() === lowerQR) {
                    return {
                        record: this.csvData[i],
                        field: this.csvHeaders[j]
                    };
                }
            }
        }
        return null;
    }

    partialMatch(qrData) {
        for (let i = 0; i < this.csvData.length; i++) {
            for (let j = 0; j < this.csvData[i].length; j++) {
                const cellValue = this.csvData[i][j];
                if (cellValue.includes(qrData) || qrData.includes(cellValue)) {
                    return {
                        record: this.csvData[i],
                        field: this.csvHeaders[j]
                    };
                }
            }
        }
        return null;
    }

    emailMatch(qrData) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(qrData)) return null;

        for (let i = 0; i < this.csvData.length; i++) {
            for (let j = 0; j < this.csvData[i].length; j++) {
                if (emailRegex.test(this.csvData[i][j]) && this.csvData[i][j].toLowerCase() === qrData.toLowerCase()) {
                    return {
                        record: this.csvData[i],
                        field: this.csvHeaders[j]
                    };
                }
            }
        }
        return null;
    }

    phoneMatch(qrData) {
        const cleanQR = qrData.replace(/\D/g, '');
        if (cleanQR.length < 10) return null;

        for (let i = 0; i < this.csvData.length; i++) {
            for (let j = 0; j < this.csvData[i].length; j++) {
                const cleanCell = this.csvData[i][j].replace(/\D/g, '');
                if (cleanCell.length >= 10 && (cleanCell.includes(cleanQR) || cleanQR.includes(cleanCell))) {
                    return {
                        record: this.csvData[i],
                        field: this.csvHeaders[j]
                    };
                }
            }
        }
        return null;
    }

    ticketIdMatch(qrData) {
        const ticketRegex = /^[A-Z]{2,3}\d{3,6}$/i;
        if (!ticketRegex.test(qrData)) return null;

        for (let i = 0; i < this.csvData.length; i++) {
            for (let j = 0; j < this.csvData[i].length; j++) {
                if (ticketRegex.test(this.csvData[i][j]) && this.csvData[i][j].toLowerCase() === qrData.toLowerCase()) {
                    return {
                        record: this.csvData[i],
                        field: this.csvHeaders[j]
                    };
                }
            }
        }
        return null;
    }

    fuzzyMatch(qrData) {
        const threshold = 0.8;
        
        for (let i = 0; i < this.csvData.length; i++) {
            for (let j = 0; j < this.csvData[i].length; j++) {
                const similarity = this.calculateSimilarity(qrData.toLowerCase(), this.csvData[i][j].toLowerCase());
                if (similarity >= threshold) {
                    return {
                        record: this.csvData[i],
                        field: this.csvHeaders[j],
                        confidence: Math.round(similarity * 100)
                    };
                }
            }
        }
        return null;
    }

    calculateSimilarity(str1, str2) {
        const longer = str1.length > str2.length ? str1 : str2;
        const shorter = str1.length > str2.length ? str2 : str1;
        
        if (longer.length === 0) return 1.0;
        
        return (longer.length - this.levenshteinDistance(longer, shorter)) / longer.length;
    }

    levenshteinDistance(str1, str2) {
        const matrix = [];
        
        for (let i = 0; i <= str2.length; i++) {
            matrix[i] = [i];
        }
        
        for (let j = 0; j <= str1.length; j++) {
            matrix[0][j] = j;
        }
        
        for (let i = 1; i <= str2.length; i++) {
            for (let j = 1; j <= str1.length; j++) {
                if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
                    matrix[i][j] = matrix[i - 1][j - 1];
                } else {
                    matrix[i][j] = Math.min(
                        matrix[i - 1][j - 1] + 1,
                        matrix[i][j - 1] + 1,
                        matrix[i - 1][j] + 1
                    );
                }
            }
        }
        
        return matrix[str2.length][str1.length];
    }

    displayValidationResult(result) {
        const container = document.getElementById('validationResults');
        const resultElement = document.createElement('div');
        
        resultElement.className = `scan-result ${result.status}`;
        
        let statusText = '';
        switch (result.status) {
            case 'valid':
                statusText = '✅ Valid';
                break;
            case 'invalid':
                statusText = '❌ Invalid';
                break;
            case 'duplicate':
                statusText = '⚠️ Duplicate';
                break;
            default:
                statusText = '❓ Unknown';
        }

        let html = `
            <h3>${statusText} - ${result.message}</h3>
            <div class="scan-data">
                <strong>QR Data:</strong> ${result.qrData}
            </div>
            <div class="scan-data">
                <strong>Timestamp:</strong> ${result.timestamp.toLocaleString()}
            </div>
        `;

        if (result.matchedRecord) {
            html += `
                <div class="match-details">
                    <h4>Matched Record Details</h4>
                    <dl class="match-info">
                        <dt>Match Type:</dt>
                        <dd>${this.getMatchTypeDescription(result.matchType)}</dd>
                        <dt>Matched Field:</dt>
                        <dd>${result.matchField}</dd>
            `;

            if (result.confidence && result.confidence < 100) {
                html += `
                        <dt>Confidence:</dt>
                        <dd>${result.confidence}%</dd>
                `;
            }

            this.csvHeaders.forEach((header, index) => {
                html += `
                        <dt>${header}:</dt>
                        <dd>${result.matchedRecord[index] || 'N/A'}</dd>
                `;
            });

            html += `
                    </dl>
                </div>
            `;
        }

        resultElement.innerHTML = html;
        
        container.innerHTML = '';
        container.appendChild(resultElement);
    }

    getMatchTypeDescription(matchType) {
        const descriptions = {
            exact: 'Exact Match',
            caseInsensitive: 'Case Insensitive Match',
            partial: 'Partial Match',
            email: 'Email Format Match',
            phone: 'Phone Number Match',
            ticketId: 'Ticket ID Pattern Match',
            fuzzy: 'Fuzzy Name Match'
        };
        return descriptions[matchType] || matchType;
    }

    addToHistory(result) {
        this.scanHistory.unshift(result);
        this.updateHistoryDisplay();
    }

    updateHistoryDisplay() {
        const container = document.getElementById('scanHistory');
        
        if (this.scanHistory.length === 0) {
            container.innerHTML = '<p class="text-secondary">No scan history available</p>';
            return;
        }

        const historyHTML = this.scanHistory.map(item => {
            let statusClass = '';
            let statusIcon = '';
            
            switch (item.status) {
                case 'valid':
                    statusClass = 'status--success';
                    statusIcon = '✅';
                    break;
                case 'invalid':
                    statusClass = 'status--error';
                    statusIcon = '❌';
                    break;
                case 'duplicate':
                    statusClass = 'status--warning';
                    statusIcon = '⚠️';
                    break;
            }

            return `
                <div class="history-item">
                    <div class="history-content">
                        <div class="history-data">${item.qrData}</div>
                        <div class="history-status">
                            <span class="status ${statusClass}">${statusIcon} ${item.message}</span>
                        </div>
                    </div>
                    <div class="history-time">${item.timestamp.toLocaleString()}</div>
                </div>
            `;
        }).join('');

        container.innerHTML = historyHTML;
    }

    clearHistory() {
        this.scanHistory = [];
        this.updateHistoryDisplay();
        this.updateAppStatus('Scan history cleared');
    }

    resetAll() {
        this.stopScanner();
        this.csvData = [];
        this.csvHeaders = [];
        this.scanHistory = [];
        
        document.getElementById('csvFile').value = '';
        document.getElementById('csvPreview').classList.add('hidden');
        document.getElementById('validationResults').innerHTML = '<p class="text-secondary">No scans performed yet</p>';
        
        this.updateCSVStatus('', '');
        this.updateHistoryDisplay();
        this.updateAppStatus('All data cleared - Ready to start over');
        
        // Reload sample data
        setTimeout(() => this.loadSampleData(), 500);
    }

    downloadHistory() {
        if (this.scanHistory.length === 0) {
            this.showError('No scan history to download');
            return;
        }

        const csvContent = this.generateHistoryCSV();
        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        
        const link = document.createElement('a');
        link.href = url;
        link.download = `scan_history_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }

    generateHistoryCSV() {
        const headers = ['Timestamp', 'QR Data', 'Status', 'Message', 'Match Type', 'Matched Field'];
        const rows = this.scanHistory.map(item => [
            item.timestamp.toISOString(),
            `"${item.qrData}"`,
            item.status,
            `"${item.message}"`,
            item.matchType || '',
            item.matchField || ''
        ]);
        
        return [headers, ...rows].map(row => row.join(',')).join('\n');
    }

    updateAppStatus(message) {
        document.getElementById('app-status').textContent = message;
    }

    updateCSVStatus(message, type) {
        const statusElement = document.getElementById('csvStatus');
        statusElement.textContent = message;
        statusElement.className = `csv-status ${type}`;
        
        if (!message) {
            statusElement.className = 'csv-status';
        }
    }

    updateScannerStatus(message, type) {
        const statusElement = document.getElementById('scannerStatus');
        const statusClass = type ? `status--${type}` : 'status--info';
        statusElement.innerHTML = `<span class="status ${statusClass}">${message}</span>`;
    }

    showLoading(show) {
        const modal = document.getElementById('loadingModal');
        if (show) {
            modal.classList.remove('hidden');
        } else {
            modal.classList.add('hidden');
        }
    }

    showError(message) {
        document.getElementById('errorMessage').textContent = message;
        document.getElementById('errorModal').classList.remove('hidden');
    }

    hideModal(modalId) {
        document.getElementById(modalId).classList.add('hidden');
    }
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new QRCSVValidator();
});

// Handle page visibility changes to stop scanner when page is hidden
document.addEventListener('visibilitychange', () => {
    if (document.hidden && window.qrValidator && window.qrValidator.isScanning) {
        window.qrValidator.stopScanner();
    }
});

// Store reference globally for debugging
window.addEventListener('load', () => {
    if (!window.qrValidator) {
        window.qrValidator = new QRCSVValidator();
    }
});