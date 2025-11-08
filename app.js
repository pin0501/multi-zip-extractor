// Application state
let uploadedZips = []; // Array of {id, name, zip, files, size, color}
let allFiles = []; // All files from all ZIPs
let fileTypes = {}; // Aggregated file types from all ZIPs
let selectedTypes = new Set();
let zipIdCounter = 0;

// Color palette for ZIP files
const ZIP_COLORS = [
  'rgba(59, 130, 246, 0.6)',
  'rgba(245, 158, 11, 0.6)',
  'rgba(34, 197, 94, 0.6)',
  'rgba(239, 68, 68, 0.6)',
  'rgba(147, 51, 234, 0.6)',
  'rgba(249, 115, 22, 0.6)',
  'rgba(236, 72, 153, 0.6)',
  'rgba(6, 182, 212, 0.6)'
];

// DOM elements
const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const processing = document.getElementById('processing');
const content = document.getElementById('content');
const zipListCard = document.getElementById('zipListCard');
const zipList = document.getElementById('zipList');
const addMoreBtn = document.getElementById('addMoreBtn');
const fileTypesGrid = document.getElementById('fileTypesGrid');
const previewList = document.getElementById('previewList');
const selectAllBtn = document.getElementById('selectAll');
const deselectAllBtn = document.getElementById('deselectAll');
const downloadBtn = document.getElementById('downloadBtn');
const selectedCount = document.getElementById('selectedCount');
const selectedSize = document.getElementById('selectedSize');

// Event listeners
uploadArea.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', handleFileSelect);
uploadArea.addEventListener('dragover', handleDragOver);
uploadArea.addEventListener('dragleave', handleDragLeave);
uploadArea.addEventListener('drop', handleDrop);
addMoreBtn.addEventListener('click', () => fileInput.click());
selectAllBtn.addEventListener('click', selectAllTypes);
deselectAllBtn.addEventListener('click', deselectAllTypes);
downloadBtn.addEventListener('click', downloadSelectedFiles);

// Handle file selection
function handleFileSelect(event) {
    const files = Array.from(event.target.files);
    if (files.length > 0) {
        processMultipleZipFiles(files);
    }
    // Reset input to allow selecting same files again
    event.target.value = '';
}

// Handle drag over
function handleDragOver(event) {
    event.preventDefault();
    uploadArea.classList.add('dragover');
}

// Handle drag leave
function handleDragLeave(event) {
    event.preventDefault();
    uploadArea.classList.remove('dragover');
}

// Handle drop
function handleDrop(event) {
    event.preventDefault();
    uploadArea.classList.remove('dragover');
    
    const files = Array.from(event.dataTransfer.files).filter(f => f.name.endsWith('.zip'));
    if (files.length > 0) {
        processMultipleZipFiles(files);
    } else {
        alert('請上傳 .zip 檔案');
    }
}

// Process multiple ZIP files
async function processMultipleZipFiles(files) {
    processing.classList.add('active');
    uploadArea.style.display = 'none';
    
    try {
        for (const file of files) {
            if (!file.name.endsWith('.zip')) continue;
            
            await processSingleZipFile(file);
        }
        
        // Aggregate all files and file types
        aggregateFilesAndTypes();
        
        // Update UI
        displayZipList();
        displayFileTypes();
        
        processing.classList.remove('active');
        content.classList.add('active');
        zipListCard.style.display = 'block';
        
    } catch (error) {
        console.error('Error processing ZIP files:', error);
        alert('處理 ZIP 檔案時發生錯誤');
        processing.classList.remove('active');
    }
}

// Process a single ZIP file
async function processSingleZipFile(file) {
    const zip = new JSZip();
    const zipData = await zip.loadAsync(file);
    
    const zipId = zipIdCounter++;
    const zipColor = ZIP_COLORS[zipId % ZIP_COLORS.length];
    const zipFiles = [];
    
    // Extract file information
    zipData.forEach((relativePath, zipEntry) => {
        if (zipEntry.dir) return;
        
        const ext = getFileExtension(relativePath);
        const fileInfo = {
            path: relativePath,
            name: relativePath.split('/').pop(),
            size: zipEntry._data.uncompressedSize,
            ext: ext,
            zipEntry: zipEntry,
            zipId: zipId,
            zipName: file.name
        };
        
        zipFiles.push(fileInfo);
    });
    
    // Add to uploaded ZIPs
    uploadedZips.push({
        id: zipId,
        name: file.name,
        zip: zipData,
        files: zipFiles,
        size: file.size,
        color: zipColor,
        expanded: false
    });
}

// Aggregate files and types from all ZIPs
function aggregateFilesAndTypes() {
    allFiles = [];
    fileTypes = {};
    
    uploadedZips.forEach(zipData => {
        zipData.files.forEach(file => {
            allFiles.push(file);
            
            if (!fileTypes[file.ext]) {
                fileTypes[file.ext] = [];
            }
            fileTypes[file.ext].push(file);
        });
    });
}

// Get file extension
function getFileExtension(filename) {
    const parts = filename.split('.');
    if (parts.length > 1) {
        return '.' + parts.pop().toLowerCase();
    }
    return '.無副檔名';
}

// Display ZIP list
function displayZipList() {
    zipList.innerHTML = '';
    
    if (uploadedZips.length === 0) {
        zipList.innerHTML = '<div class="empty-state">尚未上傳任何 ZIP 檔案</div>';
        return;
    }
    
    uploadedZips.forEach(zipData => {
        const zipItem = document.createElement('div');
        zipItem.className = 'zip-item';
        zipItem.dataset.zipId = zipData.id;
        
        // Header
        const header = document.createElement('div');
        header.className = 'zip-item-header';
        
        const info = document.createElement('div');
        info.className = 'zip-item-info';
        
        const colorBadge = document.createElement('div');
        colorBadge.className = 'zip-color-badge';
        colorBadge.style.backgroundColor = zipData.color;
        
        const nameSpan = document.createElement('span');
        nameSpan.className = 'zip-item-name';
        nameSpan.textContent = zipData.name;
        
        const meta = document.createElement('div');
        meta.className = 'zip-item-meta';
        meta.innerHTML = `
            <span>${formatFileSize(zipData.size)}</span>
            <span>${zipData.files.length} 個檔案</span>
        `;
        
        info.appendChild(colorBadge);
        info.appendChild(nameSpan);
        info.appendChild(meta);
        
        const actions = document.createElement('div');
        actions.className = 'zip-item-actions';
        
        const removeBtn = document.createElement('button');
        removeBtn.className = 'btn btn-danger btn-sm';
        removeBtn.textContent = '✕ 移除';
        removeBtn.onclick = (e) => {
            e.stopPropagation();
            removeZip(zipData.id);
        };
        
        const toggle = document.createElement('span');
        toggle.className = 'zip-item-toggle';
        toggle.textContent = '▼';
        if (zipData.expanded) {
            toggle.classList.add('expanded');
        }
        
        actions.appendChild(removeBtn);
        actions.appendChild(toggle);
        
        header.appendChild(info);
        header.appendChild(actions);
        
        header.onclick = () => toggleZipDetails(zipData.id);
        
        // Details
        const details = document.createElement('div');
        details.className = 'zip-item-details';
        if (zipData.expanded) {
            details.classList.add('expanded');
        }
        
        const typeStats = {};
        zipData.files.forEach(file => {
            typeStats[file.ext] = (typeStats[file.ext] || 0) + 1;
        });
        
        const statsList = Object.entries(typeStats)
            .sort((a, b) => b[1] - a[1])
            .map(([ext, count]) => `<strong>${ext}</strong>: ${count} 個檔案`)
            .join('<br>');
        
        details.innerHTML = `
            <div><strong>檔案類型統計：</strong></div>
            <div style="margin-top: 8px;">${statsList}</div>
        `;
        
        zipItem.appendChild(header);
        zipItem.appendChild(details);
        zipList.appendChild(zipItem);
    });
}

// Toggle ZIP details
function toggleZipDetails(zipId) {
    const zipData = uploadedZips.find(z => z.id === zipId);
    if (!zipData) return;
    
    zipData.expanded = !zipData.expanded;
    displayZipList();
}

// Remove ZIP
function removeZip(zipId) {
    uploadedZips = uploadedZips.filter(z => z.id !== zipId);
    
    if (uploadedZips.length === 0) {
        resetUI();
        return;
    }
    
    aggregateFilesAndTypes();
    displayZipList();
    displayFileTypes();
    updatePreview();
}

// Display file types
function displayFileTypes() {
    fileTypesGrid.innerHTML = '';
    
    if (Object.keys(fileTypes).length === 0) {
        fileTypesGrid.innerHTML = '<div class="empty-state">沒有找到檔案</div>';
        return;
    }
    
    // Sort file types by count (descending)
    const sortedTypes = Object.keys(fileTypes).sort((a, b) => {
        return fileTypes[b].length - fileTypes[a].length;
    });
    
    sortedTypes.forEach(ext => {
        const count = fileTypes[ext].length;
        
        const item = document.createElement('div');
        item.className = 'file-type-item';
        
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.id = `type-${ext}`;
        checkbox.dataset.ext = ext;
        checkbox.addEventListener('change', handleTypeSelection);
        
        const label = document.createElement('label');
        label.className = 'file-type-label';
        label.htmlFor = `type-${ext}`;
        
        const extSpan = document.createElement('span');
        extSpan.className = 'file-type-ext';
        extSpan.textContent = ext;
        
        const countSpan = document.createElement('span');
        countSpan.className = 'file-count';
        countSpan.textContent = count;
        
        label.appendChild(extSpan);
        label.appendChild(countSpan);
        
        item.appendChild(checkbox);
        item.appendChild(label);
        
        fileTypesGrid.appendChild(item);
    });
    
    updatePreview();
}

// Handle type selection
function handleTypeSelection(event) {
    const ext = event.target.dataset.ext;
    
    if (event.target.checked) {
        selectedTypes.add(ext);
    } else {
        selectedTypes.delete(ext);
    }
    
    updatePreview();
}

// Select all types
function selectAllTypes() {
    const checkboxes = fileTypesGrid.querySelectorAll('input[type="checkbox"]');
    checkboxes.forEach(checkbox => {
        checkbox.checked = true;
        selectedTypes.add(checkbox.dataset.ext);
    });
    updatePreview();
}

// Deselect all types
function deselectAllTypes() {
    const checkboxes = fileTypesGrid.querySelectorAll('input[type="checkbox"]');
    checkboxes.forEach(checkbox => {
        checkbox.checked = false;
        selectedTypes.delete(checkbox.dataset.ext);
    });
    updatePreview();
}

// Update preview
function updatePreview() {
    previewList.innerHTML = '';
    
    // Get selected files
    const selectedFiles = allFiles.filter(file => selectedTypes.has(file.ext));
    
    if (selectedFiles.length === 0) {
        previewList.innerHTML = '<div class="empty-state">請選擇檔案類型以查看預覽</div>';
        downloadBtn.disabled = true;
    } else {
        // Group files by ZIP
        const filesByZip = {};
        selectedFiles.forEach(file => {
            if (!filesByZip[file.zipId]) {
                filesByZip[file.zipId] = [];
            }
            filesByZip[file.zipId].push(file);
        });
        
        // Display grouped by ZIP
        Object.entries(filesByZip).forEach(([zipId, files]) => {
            const zipData = uploadedZips.find(z => z.id === parseInt(zipId));
            if (!zipData) return;
            
            // ZIP group header
            const groupHeader = document.createElement('div');
            groupHeader.style.cssText = `
                display: flex;
                align-items: center;
                gap: 8px;
                padding: 12px;
                background-color: ${zipData.color.replace('0.6', '0.15')};
                border-left: 3px solid ${zipData.color};
                margin-top: 12px;
                margin-bottom: 4px;
                font-weight: 550;
            `;
            
            const colorBadge = document.createElement('div');
            colorBadge.className = 'zip-color-badge';
            colorBadge.style.backgroundColor = zipData.color;
            
            groupHeader.appendChild(colorBadge);
            groupHeader.appendChild(document.createTextNode(`${zipData.name} (${files.length} 個檔案)`));
            previewList.appendChild(groupHeader);
            
            // Files in this ZIP
            files.forEach(file => {
                const item = document.createElement('div');
                item.className = 'file-item';
                item.style.paddingLeft = '24px';
                
                const pathDiv = document.createElement('div');
                pathDiv.className = 'file-path';
                pathDiv.textContent = file.path;
                
                const sizeDiv = document.createElement('div');
                sizeDiv.className = 'file-size';
                sizeDiv.textContent = formatFileSize(file.size);
                
                item.appendChild(pathDiv);
                item.appendChild(sizeDiv);
                
                previewList.appendChild(item);
            });
        });
        
        downloadBtn.disabled = false;
    }
    
    // Update stats
    const totalSize = selectedFiles.reduce((sum, file) => sum + file.size, 0);
    selectedCount.textContent = selectedFiles.length;
    selectedSize.textContent = formatFileSize(totalSize);
}

// Format file size
function formatFileSize(bytes) {
    if (bytes === 0) return '0 B';
    
    const units = ['B', 'KB', 'MB', 'GB'];
    const k = 1024;
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return (bytes / Math.pow(k, i)).toFixed(2) + ' ' + units[i];
}

// Download selected files
async function downloadSelectedFiles() {
    // Validation: Check if any file types are selected
    if (selectedTypes.size === 0) {
        alert('請選擇至少一個檔案類型');
        return;
    }
    
    // Validation: Check if any ZIP files are uploaded
    if (uploadedZips.length === 0) {
        alert('請先上傳ZIP檔案');
        return;
    }
    
    // Get selected files
    const selectedFiles = allFiles.filter(file => selectedTypes.has(file.ext));
    
    // Validation: Check if there are any files to download
    if (selectedFiles.length === 0) {
        alert('沒有符合選擇條件的檔案');
        return;
    }
    
    // Disable button and show progress
    downloadBtn.disabled = true;
    const originalText = downloadBtn.textContent;
    downloadBtn.textContent = '⏳ 正在準備下載...';
    downloadBtn.style.opacity = '0.7';
    
    console.log('開始下載流程...');
    console.log('選中的檔案數量:', selectedFiles.length);
    
    try {
        // Create new ZIP
        const newZip = new JSZip();
        console.log('JSZip實例已創建');
        
        // Add selected files to new ZIP with progress tracking
        let processedCount = 0;
        const totalCount = selectedFiles.length;
        
        console.log('開始處理檔案...');
        
        for (const file of selectedFiles) {
            try {
                // Get file content as arraybuffer for better compatibility
                const content = await file.zipEntry.async('arraybuffer');
                
                // Verify content was retrieved
                if (!content) {
                    console.warn(`檔案 ${file.path} 內容為空`);
                    continue;
                }
                
                // Add to new ZIP with full path to preserve folder structure
                newZip.file(file.path, content, {
                    binary: true
                });
                
                // Update progress
                processedCount++;
                if (processedCount % 10 === 0 || processedCount === totalCount) {
                    downloadBtn.textContent = `⏳ 正在處理... ${processedCount}/${totalCount}`;
                    console.log(`已處理: ${processedCount}/${totalCount}`);
                }
            } catch (fileError) {
                console.error(`處理檔案 ${file.path} 時出錯:`, fileError);
                // Continue with other files
            }
        }
        
        console.log(`共處理了 ${processedCount} 個檔案`);
        
        // Verify files were added to ZIP
        const fileCount = Object.keys(newZip.files).length;
        if (fileCount === 0) {
            throw new Error('沒有檔案被添加到ZIP中');
        }
        
        console.log(`ZIP中包含 ${fileCount} 個檔案`);
        
        // Generate ZIP file
        downloadBtn.textContent = '⏳ 正在生成ZIP檔案...';
        console.log('開始生成ZIP blob...');
        
        const blob = await newZip.generateAsync({
            type: 'blob',
            compression: 'DEFLATE',
            compressionOptions: {
                level: 6
            }
        }, function updateCallback(metadata) {
            // Update progress during generation
            const percent = metadata.percent.toFixed(0);
            downloadBtn.textContent = `⏳ 正在壓縮... ${percent}%`;
        });
        
        // Verify blob was created successfully
        if (!blob || blob.size === 0) {
            throw new Error('生成的ZIP檔案無效（大小為0）');
        }
        
        console.log('ZIP blob已生成，大小:', blob.size, 'bytes');
        
        downloadBtn.textContent = '⏳ 觸發下載...';
        
        // Method 1: Try standard download approach
        try {
            const url = URL.createObjectURL(blob);
            console.log('Blob URL已創建:', url);
            
            const a = document.createElement('a');
            a.href = url;
            a.download = 'extracted_files.zip';
            a.style.display = 'none';
            
            // Append to body
            document.body.appendChild(a);
            console.log('下載連結已添加到DOM');
            
            // Wait a moment to ensure DOM update
            await new Promise(resolve => setTimeout(resolve, 50));
            
            // Trigger click
            console.log('觸發點擊事件...');
            a.click();
            
            // Wait for download to start
            await new Promise(resolve => setTimeout(resolve, 200));
            
            // Clean up
            document.body.removeChild(a);
            console.log('下載連結已從DOM移除');
            
            // Revoke URL after delay
            setTimeout(() => {
                URL.revokeObjectURL(url);
                console.log('Blob URL已釋放');
            }, 2000);
            
            console.log('下載已觸發');
            
        } catch (downloadError) {
            console.error('標準下載方法失敗:', downloadError);
            
            // Method 2: Fallback for IE/Edge
            if (window.navigator && window.navigator.msSaveOrOpenBlob) {
                console.log('嘗試使用 msSaveOrOpenBlob...');
                window.navigator.msSaveOrOpenBlob(blob, 'extracted_files.zip');
            } else {
                // Method 3: Create a manual download link
                console.log('創建手動下載連結...');
                const url = URL.createObjectURL(blob);
                const message = `自動下載可能被阻止。請點擊以下連結手動下載：\n\n`;
                const manualLink = document.createElement('a');
                manualLink.href = url;
                manualLink.download = 'extracted_files.zip';
                manualLink.textContent = '點擊這裡下載 extracted_files.zip';
                manualLink.style.cssText = 'color: var(--color-primary); text-decoration: underline; font-weight: bold;';
                
                const linkContainer = document.createElement('div');
                linkContainer.style.cssText = 'margin-top: 16px; padding: 16px; background: var(--color-bg-1); border-radius: var(--radius-base); text-align: center;';
                linkContainer.innerHTML = '<p style="margin: 0 0 12px 0; font-weight: bold;">請手動下載檔案：</p>';
                linkContainer.appendChild(manualLink);
                
                downloadBtn.parentElement.appendChild(linkContainer);
                
                throw new Error('需要手動下載');
            }
        }
        
        // Show success message
        downloadBtn.textContent = '✓ 檔案下載成功！';
        downloadBtn.style.opacity = '1';
        downloadBtn.style.backgroundColor = 'var(--color-success)';
        
        console.log('下載流程完成');
        
        // Reset button after 3 seconds
        setTimeout(() => {
            downloadBtn.textContent = originalText;
            downloadBtn.disabled = false;
            downloadBtn.style.backgroundColor = '';
            downloadBtn.style.opacity = '1';
        }, 3000);
        
    } catch (error) {
        console.error('生成ZIP時發生錯誤:', error);
        console.error('錯誤堆疊:', error.stack);
        
        // Show detailed error message
        let errorMessage = '生成ZIP檔案時發生錯誤：\n' + error.message;
        if (error.message !== '需要手動下載') {
            alert(errorMessage);
        }
        
        // Reset button with error state
        if (error.message !== '需要手動下載') {
            downloadBtn.textContent = '❌ 下載失敗 - 請查看控制台';
            downloadBtn.style.backgroundColor = 'rgba(var(--color-error-rgb), 0.2)';
        } else {
            downloadBtn.textContent = '⚠️ 請使用下方連結手動下載';
            downloadBtn.style.backgroundColor = 'rgba(var(--color-warning-rgb), 0.2)';
        }
        downloadBtn.style.opacity = '1';
        
        setTimeout(() => {
            downloadBtn.textContent = originalText;
            downloadBtn.disabled = false;
            downloadBtn.style.backgroundColor = '';
            downloadBtn.style.opacity = '1';
        }, 5000);
    }
}

// Reset UI
function resetUI() {
    uploadedZips = [];
    allFiles = [];
    fileTypes = {};
    selectedTypes.clear();
    processing.classList.remove('active');
    content.classList.remove('active');
    zipListCard.style.display = 'none';
    uploadArea.style.display = 'block';
    fileInput.value = '';
}