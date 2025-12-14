document.addEventListener('DOMContentLoaded', (event) => {
    // Ang lahat ng code, kasama ang variable declarations at listeners, ay safe na dito.

    let selectedImages = [];

    // ===================================================================================
    // 1. CACHE DOM ELEMENTS
    // ===================================================================================
    const reportForm = document.getElementById("report-form");
    // Cropper-related elements
    const cropModal = document.getElementById('cropModal');
    const imageToCrop = document.getElementById('imageToCrop');
    const cropButton = document.getElementById('cropButton');
    const cancelCropButton = document.getElementById('cancelCropButton');
    let cropper;
    let filesToProcess = [];

    const imageInput = document.getElementById("imageInput");
    const previewDiv = document.getElementById("preview");
    const printDiv = document.getElementById("printDiv");
    const loadingSpinner = document.getElementById("loadingSpinner");
    const jsonInput = document.getElementById("jsonInput");
    // Print Options Modal elements
    const printOptionsModal = document.getElementById('printOptionsModal');
    const paperSizeSelect = document.getElementById('paperSizeSelect');
    const generatePdfBtn = document.getElementById('generatePdfBtn');
    const cancelPrintBtn = document.getElementById('cancelPrintBtn');
    // PDF Preview Modal elements
    const pdfPreviewModal = document.getElementById('pdfPreviewModal');
    const pdfPreviewFrame = document.getElementById('pdfPreviewFrame');
    const savePdfFromPreviewBtn = document.getElementById('savePdfFromPreviewBtn');
    const closePdfPreviewBtn = document.getElementById('closePdfPreviewBtn');
    let generatedPdfForSave = null; // To hold the generated PDF object
    // Native Print Preview Modal elements
    const nativePrintPreviewModal = document.getElementById('nativePrintPreviewModal');
    const nativePrintPreviewContent = document.getElementById('nativePrintPreviewContent');
    const confirmPrintBtn = document.getElementById('confirmPrintBtn');
    const closeNativePrintPreviewBtn = document.getElementById('closeNativePrintPreviewBtn');

    // Determine report type for local storage and dynamic printing
    let currentReportType = '';
    if (document.title.includes('Nasal')) {
        currentReportType = 'nasal';
    } else if (document.title.includes('Laryngeal')) {
        currentReportType = 'laryngeal';
    } else if (document.title.includes('ENT Endoscopy System')) {
        currentReportType = 'index';
    } else if (document.title.includes('Settings')) {
        currentReportType = 'settings';
    }
    const localStorageKey = currentReportType ? `${currentReportType}EndoscopyData` : 'endoscopyData'; // Fallback
    // Optional: Only cache patientNameInput if needed globally
    const patientNameInput = document.getElementById("patientName");

    // Check if the form was successfully loaded. If not, stop execution.
    if (!reportForm) {
        // If it's not a report page, this is fine. We'll check for other logic.
        console.log("Not a report page. Looking for settings form...");
    }

    // ===================================================================================
    // EVENT LISTENERS
    // ===================================================================================
    // Attach listeners only if the elements exist on the current page.
    // This makes the script more robust and prevents errors on other pages.
    
    // Listeners for report pages (Nasal/Laryngeal)
    if (currentReportType === 'nasal' || currentReportType === 'laryngeal') {
        document.getElementById('imageInput')?.addEventListener('change', handleImageUpload);
        
        // Simplified button listeners
        document.getElementById('loadJsonBtn')?.addEventListener('click', () => document.getElementById('jsonInput').click());
        // The "Save as PDF" button now directly calls printReport with default options
        document.getElementById('savePdfBtn')?.addEventListener('click', () => printReport({ showPreview: true }));
        document.getElementById('printBtn')?.addEventListener('click', handleNativePrint);
        document.getElementById('clearFormBtn')?.addEventListener('click', () => clearForm(true));
        
        // Attach listener for the JSON file input
        document.getElementById('jsonInput')?.addEventListener('change', loadFile);

        // Listeners for the new Print Options Modal
        generatePdfBtn?.addEventListener('click', () => {
            const selectedSize = paperSizeSelect.value;
            printOptionsModal.style.display = 'none';
            // Call generatePdf and tell it to show the preview
            printReport({ paperFormat: selectedSize, showPreview: true });
        });
        cancelPrintBtn?.addEventListener('click', () => printOptionsModal.style.display = 'none');

        // Listeners for the new PDF Preview Modal
        savePdfFromPreviewBtn?.addEventListener('click', () => {
            if (generatedPdfForSave) {
                generatedPdfForSave.pdf.save(generatedPdfForSave.pdfFilename);
            }
            pdfPreviewModal.style.display = 'none';
        });
        closePdfPreviewBtn?.addEventListener('click', () => {
            pdfPreviewModal.style.display = 'none';
            // Revoke the blob URL to free up memory
            if (pdfPreviewFrame.src.startsWith('blob:')) {
                URL.revokeObjectURL(pdfPreviewFrame.src);
            }
        });

        // Listeners for the new Native Print Preview Modal
        confirmPrintBtn?.addEventListener('click', () => window.print());
        closeNativePrintPreviewBtn?.addEventListener('click', () => nativePrintPreviewModal.style.display = 'none');

        // ===================================================================================
        // SIGNATURE PAD LOGIC (MOVED HERE)
        // ===================================================================================
        // Cache signature elements ONLY when on the correct page
        const signatureModal = document.getElementById('signatureModal');
        const signaturePadCanvas = document.getElementById('signature-pad');
        const saveSignatureBtn = document.getElementById('saveSignatureBtn');
        const clearSignatureBtn = document.getElementById('clearSignatureBtn');
        const cancelSignatureBtn = document.getElementById('cancelSignatureBtn');
        const signaturePreviewContainer = document.getElementById('signature-preview-container');
        const signaturePreview = document.getElementById('signature-preview');
        const signaturePlaceholder = document.getElementById('signature-placeholder');
        const doctorSignatureInput = document.getElementById('doctorSignature');
        let signaturePad;

        // Now, check if the canvas exists before initializing
        if (signaturePadCanvas) {
            signaturePad = new SignaturePad(signaturePadCanvas, {
                backgroundColor: 'rgb(255, 255, 255)'
            });

            // Open modal
            signaturePreviewContainer.addEventListener('click', () => {
                signatureModal.style.display = 'flex';
                // Adjust canvas size on open to ensure it's correctly sized
                const ratio = Math.max(window.devicePixelRatio || 1, 1);
                signaturePadCanvas.width = signaturePadCanvas.offsetWidth * ratio;
                signaturePadCanvas.height = signaturePadCanvas.offsetHeight * ratio;
                signaturePadCanvas.getContext("2d").scale(ratio, ratio);
                signaturePad.clear(); // Clear any previous content
            });

            // Save signature
            saveSignatureBtn.addEventListener('click', () => {
                if (signaturePad.isEmpty()) {
                    alert("Please provide a signature first.");
                } else {
                    const dataURL = signaturePad.toDataURL('image/png');
                    signaturePreview.src = dataURL;
                    signaturePreview.style.display = 'block';
                    signaturePlaceholder.style.display = 'none';
                    doctorSignatureInput.value = dataURL; // Store in hidden input
                    signatureModal.style.display = 'none';
                    saveToLocal(); // Auto-save after signing
                }
            });

            // Clear signature
            clearSignatureBtn.addEventListener('click', () => {
                signaturePad.clear();
            });

            // Cancel
            cancelSignatureBtn.addEventListener('click', () => {
                signatureModal.style.display = 'none';
            });
        }

        function clearSavedSignature() {
            signaturePreview.src = '';
            signaturePreview.style.display = 'none';
            signaturePlaceholder.style.display = 'block';
            doctorSignatureInput.value = '';
            saveToLocal();
        }

        function loadDataIntoForm(data) {
            clearFormWithoutConfirmation();
            for (const key in data) {
                if (key === 'images') {
                    selectedImages = data.images || [];
                    refreshPreview();
                } else if (key === 'procedureDate') {
                    const element = document.getElementById(key);
                    if (element) {
                        element.value = data[key] ? data[key] : getTodayDate();
                    }
                } else {
                    const element = document.getElementById(key);
                    if (element) element.value = data[key] || '';
                }
            }
            // Restore signature
            if (data.doctorSignature) {
                doctorSignatureInput.value = data.doctorSignature;
                signaturePreview.src = data.doctorSignature;
                signaturePreview.style.display = 'block';
                signaturePlaceholder.style.display = 'none';
            }
        }

        // ===================================================================================
        // 7. AUTO-SAVE & AUTO-LOAD LOGIC (MOVED HERE)
        // ===================================================================================
        function saveToLocal() {
            const data = getFormData();
            localStorage.setItem(localStorageKey, JSON.stringify(data));
        }

        // Add auto-save listeners to all form elements
        Array.from(reportForm.elements).forEach(element => {
            if (element.type !== 'file' && element.tagName !== 'BUTTON') {
                element.addEventListener('input', saveToLocal);
            }
        });

        // Auto-load from localStorage
        const saved = localStorage.getItem(localStorageKey);
        if (saved) {
            const data = JSON.parse(saved);
            loadDataIntoForm(data);
        }
    }

    // ===================================================================================
    // THEME (DARK MODE) SWITCHER
    // ===================================================================================
    const themeToggle = document.getElementById('theme-toggle');
    const currentTheme = localStorage.getItem('theme');

    if (currentTheme === 'dark') {
        document.body.classList.add('dark-mode');
        if (themeToggle) themeToggle.checked = true;
    }

    if (themeToggle) {
        themeToggle.addEventListener('change', function() {
            if (this.checked) {
                document.body.classList.add('dark-mode');
                localStorage.setItem('theme', 'dark');
            } else {
                document.body.classList.remove('dark-mode');
                localStorage.setItem('theme', 'light');
            }
        });
    }

    // ===================================================================================
    // SETTINGS PAGE LOGIC
    // ===================================================================================
    if (currentReportType === 'settings') {
        const settingsForm = document.getElementById('settings-form');
        const saveBtn = document.getElementById('saveSettingsBtn');
        const settingsStorageKey = 'clinicSettings';

        // Function to save settings
        function saveSettings() {
            const settings = {
                clinicName: settingsForm.elements.clinicName.value,
                clinicAddress: settingsForm.elements.clinicAddress.value,
                clinicPhone: settingsForm.elements.clinicPhone.value,
                clinicWebsite: settingsForm.elements.clinicWebsite.value,
            };
            localStorage.setItem(settingsStorageKey, JSON.stringify(settings));
            alert('Settings saved successfully!');
        }

        // Load existing settings into the form
        const savedSettings = JSON.parse(localStorage.getItem(settingsStorageKey) || '{}');
        settingsForm.elements.clinicName.value = savedSettings.clinicName || '';
        settingsForm.elements.clinicAddress.value = savedSettings.clinicAddress || '';
        settingsForm.elements.clinicPhone.value = savedSettings.clinicPhone || '';
        settingsForm.elements.clinicWebsite.value = savedSettings.clinicWebsite || '';

        saveBtn.addEventListener('click', saveSettings);
    }

    // This function is no longer used by any buttons, but we'll keep it here
    // in case it's needed for other purposes. It's the old download logic.
    function saveFile() {
        console.warn("saveFile() is deprecated. Use downloadAsJson() instead.");
        downloadAsJson();
    }

    // ===================================================================================
    // 2. HELPER FUNCTION: GET ALL FORM DATA
    // ===================================================================================
    function getFormData() {
        const data = {};
        // *** FIX: Check if reportForm exists before trying to access its elements ***
        if (!reportForm) {
            return data; // Return empty object if not on a report page
        }
        const formElements = reportForm.elements;

        for (let i = 0; i < formElements.length; i++) {
            const element = formElements[i];
            if (element.id && element.type !== 'file' && element.tagName !== 'BUTTON' && element.name) {
                data[element.id] = element.value;
            }
        }
        data.images = selectedImages;
        return data;
    }

    // ===================================================================================
    // 3. IMAGE HANDLING (Function body remains the same)
    // ===================================================================================
    function processNextFile() {
        if (filesToProcess.length === 0) {
            imageInput.value = null; // Clear the input
            return;
        }
        const file = filesToProcess.shift();
        const reader = new FileReader();
        reader.onload = (e) => {
            imageToCrop.src = e.target.result;
            cropModal.style.display = 'flex';
            cropper = new Cropper(imageToCrop, {
                aspectRatio: 16 / 9,
                viewMode: 1,
                autoCropArea: 0.8,
            });
        };
        reader.readAsDataURL(file);
    }

    function handleImageUpload() {
        const files = Array.from(this.files);
        if (selectedImages.length + files.length > 6) {
            alert("Maximum of 6 images allowed.");
            this.value = null; // Clear the file input
            return;
        }

        files.forEach(file => {
            const reader = new FileReader();
            reader.onload = (e) => {
                selectedImages.push(e.target.result);
                refreshPreview(); // Refresh after each image is loaded
            };
            reader.readAsDataURL(file);
        });

        this.value = null; // Clear the input after processing
    }

    function closeAndCleanupCropper() {
        if (cropper) {
            cropper.destroy();
            cropper = null;
        }
        cropModal.style.display = 'none';
        imageToCrop.src = '';
    }

    // The crop feature is removed, so we can disable these listeners.
    // if (cropButton) {
    //     cropButton.addEventListener('click', ...);
    // }
    // if (cancelCropButton) {
    //     cancelCropButton.addEventListener('click', ...);
    // }

    function addImageToPreview(base64, index = selectedImages.length - 1) {
        const container = document.createElement("div");
        container.style.position = "relative";
        container.style.display = "inline-block";
        container.style.margin = "5px";
        container.draggable = true;
        container.dataset.index = index;

        const img = document.createElement("img");
        img.src = base64;
        img.style.maxHeight = "150px";
        img.style.border = "1px solid #ddd";
        img.style.borderRadius = "4px";

        const removeBtn = document.createElement("button");
        removeBtn.textContent = "×"; // Use × instead of X for better look
        removeBtn.style.position = "absolute";
        removeBtn.style.top = "5px";
        removeBtn.style.right = "5px";
        removeBtn.style.background = "rgba(220, 53, 69, 0.9)"; // Semi-transparent red
        removeBtn.style.color = "white";
        removeBtn.style.border = "2px solid white";
        removeBtn.style.borderRadius = "50%";
        removeBtn.style.width = "25px";
        removeBtn.style.height = "25px";
        removeBtn.style.cursor = "pointer";
        removeBtn.style.fontSize = "16px";
        removeBtn.style.fontWeight = "bold";
        removeBtn.style.display = "flex";
        removeBtn.style.alignItems = "center";
        removeBtn.style.justifyContent = "center";
        removeBtn.style.transition = "background-color 0.3s";
        removeBtn.onmouseover = () => removeBtn.style.background = "rgba(220, 53, 69, 1)";
        removeBtn.onmouseout = () => removeBtn.style.background = "rgba(220, 53, 69, 0.9)";
        removeBtn.onclick = function() {
            const idx = parseInt(container.dataset.index);
            selectedImages.splice(idx, 1);
            refreshPreview();
        };

        // Drag events
        container.addEventListener('dragstart', (e) => {
            // When dragging starts, store the index of the item being dragged.
            e.dataTransfer.setData('text/plain', container.dataset.index);
            // Make the dragged item semi-transparent for a visual cue.
            container.style.opacity = '0.5';
        });

        container.addEventListener('dragend', (e) => {
            // When dragging ends, restore the item's opacity.
            container.style.opacity = '1';
            // Clean up any lingering drag-over styles from all items.
            document.querySelectorAll('#preview > div').forEach(el => el.classList.remove('drag-over'));
        });

        container.addEventListener('dragover', (e) => {
            // This is necessary to allow a drop to occur.
            e.preventDefault();
        });

        container.addEventListener('dragenter', (e) => {
            // Add the visual indicator when dragging over an element.
            container.classList.add('drag-over');
        });

        container.addEventListener('dragleave', (e) => {
            // Remove the visual indicator when dragging leaves an element.
            container.classList.remove('drag-over');
        });

        container.addEventListener('drop', (e) => {
            e.preventDefault();
            // Remove the visual indicator on drop.
            container.classList.remove('drag-over');
            const draggedIndex = parseInt(e.dataTransfer.getData('text/plain'));
            const targetIndex = parseInt(container.dataset.index);
            if (draggedIndex !== targetIndex) {
                // If dropped on a different item, swap their positions in the array.
                [selectedImages[draggedIndex], selectedImages[targetIndex]] = [selectedImages[targetIndex], selectedImages[draggedIndex]];
                refreshPreview();
            }
        });

        container.appendChild(img);
        container.appendChild(removeBtn);
        previewDiv.appendChild(container);
    }

    function refreshPreview() {
        previewDiv.innerHTML = "";
        selectedImages.forEach((base64, idx) => addImageToPreview(base64, idx));
    }

    function saveRecordToLocalDB() {
        const data = getFormData();
        if (!data.patientName || !data.patientName.trim()) {
            alert('Please enter a patient name before saving.');
            return;
        }

        const dbKey = 'entRecordsDB';
        const allRecords = JSON.parse(localStorage.getItem(dbKey) || '[]');
        
        const newRecord = {
            id: `rec_${Date.now()}`,
            patientName: data.patientName,
            reportType: currentReportType,
            timestamp: new Date().toISOString(),
            data: data
        };

        allRecords.push(newRecord);
        localStorage.setItem(dbKey, JSON.stringify(allRecords));
        alert(`Record for ${data.patientName} saved successfully to the browser's local database.`);
    }

    function downloadAsJson() {
        const data = getFormData();
        const filename = (data.patientName && data.patientName.trim() ? data.patientName.trim().replace(/\s/g, "_") : "report") + `_${currentReportType}_endoscopy.json`;
        const json = JSON.stringify(data, null, 2);
        const blob = new Blob([json], {type: "application/json"});
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a); 
        a.click();
        document.body.removeChild(a); 
    }

    // ===================================================================================
    // 6. CLEAR FORM FUNCTION
    // ===================================================================================
    // New helper function to clear form without confirmation
    function clearFormWithoutConfirmation() {
        // Reset all form elements
        if (reportForm) { // Ensure reportForm exists before trying to access its elements
            const formElements = reportForm.elements;
            for (let i = 0; i < formElements.length; i++) {
                const element = formElements[i];
                if (element.type !== 'file' && element.tagName !== 'BUTTON') {
                    element.value = '';
                }
            }
            // Clear images
            selectedImages = [];
            refreshPreview();
        }
    }

    function clearForm(withConfirmation = false) {
        // *** FIX: Prevent error on pages without a form ***
        if (!reportForm) {
            console.warn("clearForm called on a page with no report form.");
            return;
        }

        const doClear = withConfirmation 
            ? confirm('Are you sure you want to clear all form data? This cannot be undone.')
            : true;
        if (doClear) {
            clearFormWithoutConfirmation();
        }
    }


    // Helper function to get today's date in YYYY-MM-DD format
    function getTodayDate() {
        const today = new Date();
        const yyyy = today.getFullYear();
        const mm = String(today.getMonth() + 1).padStart(2, '0'); // Months are 0-indexed
        const dd = String(today.getDate()).padStart(2, '0');
        return `${yyyy}-${mm}-${dd}`;
    }

    // Initialize date field if it exists and is empty
    const procedureDateInput = document.getElementById('procedureDate');
    if (procedureDateInput && !procedureDateInput.value) {
        procedureDateInput.value = getTodayDate();
    }

    // Function to generate Nasal Findings HTML
    function getNasalFindingsHtml(data) {
        return `
            <h3 style="font-size: 14px; margin: 0;">Nasal Findings</h3>
            <p style="margin: 0;"><strong>Septum:</strong> ${data.septum || 'Normal'}</p>
            <p style="margin: 0;"><strong>Discharge:</strong> ${data.discharge || 'None'}</p>
            <p style="margin: 0;"><strong>Mucosa:</strong> ${data.mucosa || 'Normal'}</p>
            <p style="margin: 0;"><strong>Inferior Turbinate:</strong> ${data.it || 'Normal'}</p>
            <p style="margin: 0;"><strong>Middle Turbinate:</strong> ${data.mt || 'Normal'}</p>
            <p style="margin: 0;"><strong>Middle Meatus:</strong> ${data.mm || 'Clear'}</p>
            <p style="margin: 0;"><strong>Inferior Meatus:</strong> ${data.im || 'Clear'}</p>
            <p style="margin: 0;"><strong>Ostiomeatal Complex:</strong> ${data.omc || 'Normal'}</p>
            <p style="margin: 0;"><strong>Nasopharynx:</strong> ${data.nasopharynx || 'Normal'}</p>
        `;
    }

    // Function to generate Laryngeal Findings HTML
    function getLaryngealFindingsHtml(data) {
        return `
            <h3 style="font-size: 14px; margin: 0;">Laryngeal Findings</h3>
            <p style="margin: 0;"><strong>Epiglottis:</strong> ${data.epiglottis || 'Normal'}</p>
            <p style="margin: 0;"><strong>Vallecula:</strong> ${data.vallecula || 'Clear'}</p>
            <p style="margin: 0;"><strong>Pyriform Sinuses:</strong> ${data.pyriformSinuses || 'Clear, Normal'}</p>
            <p style="margin: 0;"><strong>Arytenoids:</strong> ${data.arytenoids || 'Mobile'}</p>
            <p style="margin: 0;"><strong>False Vocal Cords:</strong> ${data.falseVocalCords || 'Normal'}</p>
            <p style="margin: 0;"><strong>True Vocal Cords:</strong> ${data.trueVocalCords || 'Normal'}</p>
            <p style="margin: 0;"><strong>Vocal Cord Mobility:</strong> ${data.vocalCordMobility || 'Symmetrical and mobile'}</p>
            <p style="margin: 0;"><strong>Subglottis:</strong> ${data.subglottis || 'Normal'}</p>
        `;
    }

    /**
     * Converts an image URL to a base64 data URI.
     * This is crucial for html2canvas to reliably render local images.
     * @param {string} url The URL of the image.
     * @returns {Promise<string>} A promise that resolves with the base64 data URI.
     */
    function imageToBase64(url) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = 'Anonymous'; // Recommended for canvas operations
            img.onload = () => {
                const canvas = document.createElement('canvas');
                canvas.width = img.width;
                canvas.height = img.height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0);
                const dataURL = canvas.toDataURL('image/png');
                resolve(dataURL);
            };
            img.onerror = (error) => {
                console.error(`Failed to load image at: ${url}`, error);
                // Resolve with an empty string or a placeholder if the image fails to load
                resolve(''); 
            };
            img.src = url;
        });
    }

    // Helper to build all report sections
    function buildReportSections(data, findingsHtml) {
        const reportContent = `
            <h3 style="font-size: 14px; margin: 10px 0 2px 0;">Patient Information</h3>
            <p style="margin: 0 0 4px 0;"><strong>Name:</strong> ${data.patientName || 'N/A'}</p>
            <p style="margin: 0 0 4px 0;"><strong>Age:</strong> ${data.patientAge || 'N/A'}</p>
            <p style="margin: 0 0 4px 0;"><strong>Sex:</strong> ${data.patientSex || 'N/A'}</p>
            <p style="margin: 0 0 4px 0;"><strong>Date:</strong> ${data.procedureDate || getTodayDate()}</p>
            ${data.referringPhysician ? `<p style="margin: 0 0 4px 0;"><strong>Referring Physician:</strong> ${data.referringPhysician}</p>` : ''}
            
            <h3 style="font-size: 14px; margin: 10px 0 2px 0;">Procedure Details</h3>
            <p style="margin: 0 0 4px 0;"><strong>Type:</strong> ${data.endoscopyType || 'N/A'}</p>
            <p style="margin: 0 0 4px 0;"><strong>Indication:</strong> ${data.indication || 'N/A'}</p>
            <p style="margin: 0 0 4px 0;"><strong>Anesthesia:</strong> ${data.anesthesiaUsed || 'N/A'}</p>
            
            ${findingsHtml}
            
            <h3 style="font-size: 14px; margin: 10px 0 2px 0;">Impression / Diagnosis</h3>
            <p style="margin: 0 0 4px 0;">${data.impression || 'N/A'}</p>

            <h3 style="font-size: 14px; margin: 10px 0 2px 0;">Recommendation / Plan</h3>
            <p style="margin: 0 0 4px 0;">${data.recommendation || 'N/A'}</p>
        `;

        const imageContainerHTML = selectedImages.length > 0 ? `
            <div class="image-print-container" style="margin-top: 15px; page-break-before: auto;">
                <h3 style="font-size: 14px; margin: 0; margin-bottom: 10px;">Endoscopy Images</h3>
                <div class="image-grid">
                    ${selectedImages.map(base64 => `<img src="${base64}" alt="Endoscopy Image">`).join('')}
                </div>
            </div>
        ` : '';

        const physicianSignature = `
            <div class="doctor-signature-section" style="margin-top: 20px; text-align: left; page-break-inside: avoid;">
                ${data.doctorSignature ? `<img src="${data.doctorSignature}" alt="Signature" style="height: 50px; width: auto; border-bottom: 1px solid #333;"><br>` : '<div style="height: 50px; width: 200px; border-bottom: 1px solid #333;"></div><br>'}
                <p style="margin: 0; padding: 0; font-size: 12px;"><strong>Physician</strong></p>
                <p style="margin: 2px 0 0 0; padding: 0; font-size: 11px;">${data.physicianName || ''}</p>
            </div>
        `;

        return { reportContent, imageContainerHTML, physicianSignature };
    }

    /**
     * Prepares the content and triggers the native browser print dialog.
     * This allows the user to choose their printer and settings.
     */
    function handleNativePrint() {
        // This function is now synchronous and much simpler.
        const data = getFormData();
        const pageTitle = document.title;
        let findingsHtml = '';
        let reportTypeDisplay = '';

        if (pageTitle.includes('Nasal')) {
            findingsHtml = getNasalFindingsHtml(data);
            reportTypeDisplay = 'NASAL ENDOSCOPY REPORT';
        } else if (pageTitle.includes('Laryngeal')) {
            findingsHtml = getLaryngealFindingsHtml(data);
            reportTypeDisplay = 'LARYNGEAL ENDOSCOPY REPORT';
        }

        // Build the report sections
        const { reportContent, imageContainerHTML, physicianSignature } = buildReportSections(data, findingsHtml);

        // --- FIX: Load and apply settings to the header ---
        const savedSettings = JSON.parse(localStorage.getItem('clinicSettings') || '{}');
        let headerHTML = document.getElementById('printHeaderTemplate').innerHTML;

        // Replace placeholders with saved settings
        headerHTML = headerHTML.replace('<strong id="printClinicName">ENT Health Clinic</strong>', `<strong>${savedSettings.clinicName || 'ENT Health Clinic'}</strong>`);
        headerHTML = headerHTML.replace('<span id="printClinicAddress">123 Medical Plaza, Wellness City, 12345</span>', `<span>${savedSettings.clinicAddress || '123 Medical Plaza, Wellness City, 12345'}</span>`);
        const phone = savedSettings.clinicPhone ? `Phone: ${savedSettings.clinicPhone}` : '';
        const web = savedSettings.clinicWebsite ? `Website: ${savedSettings.clinicWebsite}` : '';
        const contactInfo = [phone, web].filter(Boolean).join(' | ') || 'Phone: (123) 456-7890 | Website: www.enthealthclinic.com';
        headerHTML = headerHTML.replace('<span id="printClinicContact">Phone: (123) 456-7890 | Website: www.enthealthclinic.com</span>', `<span>${contactInfo}</span>`);

        const finalHtml = `
            ${headerHTML}
            <h2 style="text-align: center; font-size: 16px; margin: 0;">${reportTypeDisplay}</h2>
            <div class="print-layout-container" style="display: flex; gap: 15px; font-size: 11px; padding: 0 5px; margin-bottom: 15px; line-height: 1.4; color: black;">
                <div class="print-content-panel" style="flex: 7;">
                    ${reportContent}
                </div>
                <div class="print-image-panel" style="flex: 5;">${imageContainerHTML}</div>
            </div>
            ${physicianSignature}`;

        // 1. Populate the hidden div that the browser will use for printing
        printDiv.innerHTML = finalHtml;
        printDiv.style.display = 'block';

        // 2. Directly call the browser's print dialog. This blocks the script.
        window.print();

        // 3. This code runs AFTER the print dialog is closed.
        printDiv.style.display = 'none';
    }

    async function printReport(options = {}) {
        const { isForEmail = false, paperFormat = 'A4', showPreview = false } = options;
        // Show spinner
        if (loadingSpinner) loadingSpinner.style.display = 'flex';

        const data = getFormData();
        const pageTitle = document.title; // e.g., "Nasal Endoscopy Report" or "Laryngeal Endoscopy Report"
        let findingsHtml = '';
        let reportTypeDisplay = '';
        let pdfFilename = 'Endoscopy_Report.pdf';

        if (pageTitle.includes('Nasal')) {
            findingsHtml = getNasalFindingsHtml(data);
            reportTypeDisplay = 'NASAL ENDOSCOPY REPORT';
            pdfFilename = `${data.patientName ? data.patientName.replace(/\s/g, '_') : 'Nasal'}_Endoscopy_Report.pdf`;
        } else if (pageTitle.includes('Laryngeal')) {
            findingsHtml = getLaryngealFindingsHtml(data);
            reportTypeDisplay = 'LARYNGEAL ENDOSCOPY REPORT';
            pdfFilename = `${data.patientName ? data.patientName.replace(/\s/g, '_') : 'Laryngeal'}_Endoscopy_Report.pdf`;
        }
        const savedSettings = JSON.parse(localStorage.getItem('clinicSettings') || '{}');

        const logoBase64 = await imageToBase64('image/rmci-logo.png');
        let headerHTML = document.getElementById('printHeaderTemplate').innerHTML;
        headerHTML = headerHTML.replace('src="image/rmci-logo.png"', `src="${logoBase64}"`);
        headerHTML = headerHTML.replace('<strong id="printClinicName">ENT Health Clinic</strong>', `<strong>${savedSettings.clinicName || 'ENT Health Clinic'}</strong>`);
        headerHTML = headerHTML.replace('<span id="printClinicAddress">123 Medical Plaza, Wellness City, 12345</span>', `<span>${savedSettings.clinicAddress || '123 Medical Plaza, Wellness City, 12345'}</span>`);
        const phone = savedSettings.clinicPhone ? `Phone: ${savedSettings.clinicPhone}` : '';
        const web = savedSettings.clinicWebsite ? `Website: ${savedSettings.clinicWebsite}` : '';
        const contactInfo = [phone, web].filter(Boolean).join(' | ') || 'Phone: (123) 456-7890 | Website: www.enthealthclinic.com';
        headerHTML = headerHTML.replace('<span id="printClinicContact">Phone: (123) 456-7890 | Website: www.enthealthclinic.com</span>', `<span>${contactInfo}</span>`);

        const { reportContent, imageContainerHTML, physicianSignature } = buildReportSections(data, findingsHtml);

        // Populate the print-only div with the report content
        printDiv.innerHTML = `
            ${headerHTML}
            <h2 style="text-align: center; font-size: 16px; margin: 0;">${reportTypeDisplay}</h2>
            <div class="print-layout-container" style="display: flex; gap: 15px; font-size: 11px; padding: 0 5px; margin-bottom: 15px; line-height: 1.4;">
                <div class="print-content-panel" style="flex: 7;">
                    ${reportContent}
                </div>
                <div class="print-image-panel" style="flex: 5;">${imageContainerHTML}</div>
            </div>
            ${physicianSignature}`;

        // Show the print div, generate PDF or print, and hide it again
        printDiv.style.display = 'block';

        // *** KEY CHANGE: Force the printDiv to an A4 aspect ratio before capture ***
        // This makes the PDF layout match the browser's print layout more closely.
        // A4 width is 210mm. We'll use a fixed pixel width to simulate it.
        const a4WidthPx = 794; // Standard A4 width in pixels at 96 DPI
        printDiv.style.width = `${a4WidthPx}px`;

        // Use a short timeout to allow the browser to render the printDiv
        // before html2canvas tries to capture it. This prevents blank/stuck PDFs.
        return new Promise((resolve, reject) => {
            setTimeout(() => {
                // Check if libraries are loaded
                if (typeof html2canvas === 'function' && typeof window.jspdf !== 'undefined') {
                    // We removed `useCORS: true` because all images (logo, signature, uploads)
                    // are either local or base64 data URIs. `useCORS` can cause issues with these.
                    // We also added better error logging.
                    html2canvas(printDiv, { 
                        scale: 2,
                        logging: true, // Enable logging for debugging
                    }).then(canvas => {
                        const imgData = canvas.toDataURL('image/png');
                        const { jsPDF } = window.jspdf;
                        const pdf = new jsPDF({
                            orientation: 'p',
                            unit: 'mm',
                            format: paperFormat.toLowerCase() // Use the selected paper size
                        });

                        const pdfWidth = pdf.internal.pageSize.getWidth();
                        const pdfHeight = pdf.internal.pageSize.getHeight();
                        
                        const imgHeight = canvas.height * pdfWidth / canvas.width;
                        let heightLeft = imgHeight;
                        let position = 0;

                        // Add the first page
                        pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, imgHeight);
                        heightLeft -= pdfHeight;

                        // Add new pages if content overflows
                        while (heightLeft > 0) {
                            position = heightLeft - imgHeight;
                            pdf.addPage(paperFormat.toLowerCase(), 'p');
                            pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, imgHeight);
                            heightLeft -= pdfHeight;
                        }
                        
                        if (showPreview) {
                            // Use blob for better compatibility
                            const pdfDataUri = pdf.output('bloburl');
                            pdfPreviewFrame.src = pdfDataUri;
                            pdfPreviewModal.style.display = 'flex';
                            generatedPdfForSave = { pdf, pdfFilename }; // Store for the save button
                            if (loadingSpinner) loadingSpinner.style.display = 'none';
                            // printDiv.style.display = 'none'; // Keep it hidden
                        } else if (!isForEmail) {
                            pdf.save(pdfFilename);
                            if (loadingSpinner) loadingSpinner.style.display = 'none';
                            // printDiv.style.display = 'none';
                        }
                        printDiv.style.display = 'none'; // Hide after processing
                        printDiv.style.width = 'auto'; // Reset width
                        resolve({ pdf, pdfFilename }); // Resolve for email functionality
                    }).catch(err => {
                        console.error("html2canvas error:", err);
                        alert("An error occurred while generating the PDF. Please check the console (F12) for details.");
                        if (loadingSpinner) loadingSpinner.style.display = 'none';
                        printDiv.style.display = 'none';
                        reject(err);
                        printDiv.style.width = 'auto'; // Reset width on error
                    });
                } else {
                    window.print();
                    // Fallback if libraries are not loaded
                    setTimeout(() => {
                        printDiv.style.display = 'none';
                        if (loadingSpinner) loadingSpinner.style.display = 'none';
                        resolve();
                    }, 100);
                }
            }, 200);
        });
    }

    function emailReport() {
        alert("The PDF report will be downloaded first. Please attach the downloaded file to the email that will open.");

        // First, call printReport to download the PDF.
        // The 'false' argument ensures it triggers the download.
        printReport({ isForEmail: false }).then(() => {
            // This part will run AFTER the PDF has been generated and the download is triggered.
            
            // Prepare and open the mailto link.
            const data = getFormData();
            const patientName = data.patientName || 'the patient';
            const subject = encodeURIComponent(`Endoscopy Report for ${patientName}`);
            
            const body = encodeURIComponent(
`Hello,

Please find the attached endoscopy report which was just downloaded.

Thank you.`
            );

            // Use a small timeout to ensure the download has started before changing location
            setTimeout(() => {
                window.location.href = `mailto:?subject=${subject}&body=${body}`;
            }, 500);

        }).catch(error => {
            // If printReport fails, the spinner is already hidden and an alert is shown.
            // We can just log it here for good measure.
            console.error("Could not prepare email because PDF generation failed.", error);
        });
    }

    // IMPORTANT: Expose functions globally if they are called via HTML inline attributes (e.g., onclick="saveFile()")
    // We no longer need to expose functions to the window object because we are using addEventListener.
    // This is a good practice to avoid polluting the global namespace.
});