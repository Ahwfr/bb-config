// Current configuration object
let currentConfig = {…defaultConfig};

// Track which variables are custom (not in definitions)
let customVariables = {};

// Initialize the editor
document.addEventListener(‘DOMContentLoaded’, () => {
setupEventListeners();
renderConfigEditor();
});

// Setup event listeners
function setupEventListeners() {
document.getElementById(‘fileInput’).addEventListener(‘change’, handleFileUpload);
document.getElementById(‘downloadConfig’).addEventListener(‘click’, downloadConfig);
document.getElementById(‘resetDefaults’).addEventListener(‘click’, resetToDefaults);
document.getElementById(‘toggleRaw’).addEventListener(‘click’, toggleRawJson);
document.getElementById(‘applyRawJson’).addEventListener(‘click’, applyRawJson);
}

// Handle file upload
function handleFileUpload(event) {
const file = event.target.files[0];
if (!file) return;

```
const reader = new FileReader();
reader.onload = (e) => {
    try {
        const uploadedConfig = JSON.parse(e.target.result);
        currentConfig = uploadedConfig;
        
        // Identify custom variables
        identifyCustomVariables();
        
        // Re-render the editor
        renderConfigEditor();
        renderCustomVariables();
        
        alert('✅ Config file loaded successfully!');
    } catch (error) {
        alert('❌ Error loading file: Invalid JSON format. Please check your file.');
        console.error('Error parsing JSON:', error);
    }
};
reader.readAsText(file);
```

}

// Identify variables not in our definitions
function identifyCustomVariables() {
customVariables = {};

```
// Get all known variable names from definitions
const knownVariables = new Set();
Object.values(configDefinitions).forEach(category => {
    Object.keys(category).forEach(key => knownVariables.add(key));
});

// Find variables in config that aren't in definitions
Object.keys(currentConfig).forEach(key => {
    if (!knownVariables.has(key)) {
        customVariables[key] = currentConfig[key];
    }
});
```

}

// Render the config editor
function renderConfigEditor() {
const container = document.getElementById(‘configSections’);
container.innerHTML = ‘’;

```
// Render each category
Object.entries(configDefinitions).forEach(([categoryName, variables]) => {
    const section = createSection(categoryName, variables);
    container.appendChild(section);
});
```

}

// Render custom variables section
function renderCustomVariables() {
const customVarsDiv = document.getElementById(‘customVariables’);
const customVarsContent = document.getElementById(‘customVariablesContent’);

```
if (Object.keys(customVariables).length === 0) {
    customVarsDiv.style.display = 'none';
    return;
}

customVarsDiv.style.display = 'block';
customVarsContent.innerHTML = '';

Object.entries(customVariables).forEach(([key, value]) => {
    const item = createCustomVariableItem(key, value);
    customVarsContent.appendChild(item);
});
```

}

// Create a section for a category
function createSection(categoryName, variables) {
const section = document.createElement(‘div’);
section.className = ‘section’;

```
const header = document.createElement('div');
header.className = 'section-header';
header.innerHTML = `
    ${categoryName}
    <span class="toggle-icon">▼</span>
`;

const content = document.createElement('div');
content.className = 'section-content';

// Add config items to this section
Object.entries(variables).forEach(([key, definition]) => {
    if (currentConfig.hasOwnProperty(key)) {
        const item = createConfigItem(key, definition, currentConfig[key]);
        content.appendChild(item);
    }
});

// Toggle section visibility
header.addEventListener('click', () => {
    content.classList.toggle('collapsed');
    header.querySelector('.toggle-icon').classList.toggle('collapsed');
});

section.appendChild(header);
section.appendChild(content);

return section;
```

}

// Create a config item
function createConfigItem(key, definition, value) {
const item = document.createElement(‘div’);
item.className = ‘config-item’;

```
const label = document.createElement('label');
label.className = 'config-label';
label.textContent = definition.label;

const description = document.createElement('span');
description.className = 'config-description';
description.textContent = definition.description;

const input = createInput(key, definition, value);

item.appendChild(label);
item.appendChild(description);
item.appendChild(input);

return item;
```

}

// Create appropriate input based on type
function createInput(key, definition, value) {
const container = document.createElement(‘div’);

```
switch (definition.type) {
    case 'boolean':
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.className = 'config-input';
        checkbox.checked = value;
        checkbox.addEventListener('change', (e) => {
            currentConfig[key] = e.target.checked;
        });
        container.appendChild(checkbox);
        
        const checkboxLabel = document.createElement('span');
        checkboxLabel.textContent = value ? ' Enabled' : ' Disabled';
        checkbox.addEventListener('change', (e) => {
            checkboxLabel.textContent = e.target.checked ? ' Enabled' : ' Disabled';
        });
        container.appendChild(checkboxLabel);
        break;
        
    case 'number':
        const number = document.createElement('input');
        number.type = 'number';
        number.className = 'config-input';
        number.value = value;
        if (definition.min !== undefined) number.min = definition.min;
        if (definition.max !== undefined) number.max = definition.max;
        number.addEventListener('change', (e) => {
            currentConfig[key] = parseFloat(e.target.value);
        });
        container.appendChild(number);
        break;
        
    case 'text':
        const text = document.createElement('input');
        text.type = 'text';
        text.className = 'config-input';
        text.value = value;
        text.addEventListener('change', (e) => {
            currentConfig[key] = e.target.value;
        });
        container.appendChild(text);
        break;
        
    default:
        const defaultInput = document.createElement('input');
        defaultInput.type = 'text';
        defaultInput.className = 'config-input';
        defaultInput.value = JSON.stringify(value);
        defaultInput.addEventListener('change', (e) => {
            try {
                currentConfig[key] = JSON.parse(e.target.value);
            } catch {
                currentConfig[key] = e.target.value;
            }
        });
        container.appendChild(defaultInput);
}

return container;
```

}

// Create custom variable item
function createCustomVariableItem(key, value) {
const item = document.createElement(‘div’);
item.className = ‘config-item’;

```
const label = document.createElement('label');
label.className = 'config-label';
label.textContent = key;

const description = document.createElement('span');
description.className = 'config-description';
description.textContent = `Type: ${typeof value}`;

const input = createCustomInput(key, value);

item.appendChild(label);
item.appendChild(description);
item.appendChild(input);

return item;
```

}

// Create input for custom variable
function createCustomInput(key, value) {
const container = document.createElement(‘div’);

```
if (typeof value === 'boolean') {
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'config-input';
    checkbox.checked = value;
    checkbox.addEventListener('change', (e) => {
        currentConfig[key] = e.target.checked;
        customVariables[key] = e.target.checked;
    });
    container.appendChild(checkbox);
    
    const checkboxLabel = document.createElement('span');
    checkboxLabel.textContent = value ? ' Enabled' : ' Disabled';
    checkbox.addEventListener('change', (e) => {
        checkboxLabel.textContent = e.target.checked ? ' Enabled' : ' Disabled';
    });
    container.appendChild(checkboxLabel);
} else if (typeof value === 'number') {
    const number = document.createElement('input');
    number.type = 'number';
    number.className = 'config-input';
    number.value = value;
    number.addEventListener('change', (e) => {
        const numValue = parseFloat(e.target.value);
        currentConfig[key] = numValue;
        customVariables[key] = numValue;
    });
    container.appendChild(number);
} else if (Array.isArray(value)) {
    // Handle arrays
    const arrayDiv = document.createElement('div');
    value.forEach((item, index) => {
        const arrayItemDiv = document.createElement('div');
        arrayItemDiv.className = 'array-input';
        
        const itemInput = document.createElement('input');
        itemInput.type = typeof item === 'number' ? 'number' : 'text';
        itemInput.className = 'config-input';
        itemInput.value = item;
        itemInput.addEventListener('change', (e) => {
            const newValue = typeof item === 'number' ? parseFloat(e.target.value) : e.target.value;
            currentConfig[key][index] = newValue;
            customVariables[key][index] = newValue;
        });
        
        const removeBtn = document.createElement('button');
        removeBtn.textContent = '✕';
        removeBtn.addEventListener('click', () => {
            currentConfig[key].splice(index, 1);
            customVariables[key].splice(index, 1);
            renderCustomVariables();
        });
        
        arrayItemDiv.appendChild(itemInput);
        arrayItemDiv.appendChild(removeBtn);
        arrayDiv.appendChild(arrayItemDiv);
    });
    
    const addBtn = document.createElement('button');
    addBtn.className = 'add-array-item';
    addBtn.textContent = '+ Add Item';
    addBtn.addEventListener('click', () => {
        const newItem = typeof value[0] === 'number' ? 0 : '';
        currentConfig[key].push(newItem);
        customVariables[key].push(newItem);
        renderCustomVariables();
    });
    
    arrayDiv.appendChild(addBtn);
    container.appendChild(arrayDiv);
} else {
    const text = document.createElement('input');
    text.type = 'text';
    text.className = 'config-input';
    text.value = typeof value === 'object' ? JSON.stringify(value) : value;
    text.addEventListener('change', (e) => {
        try {
            const parsed = JSON.parse(e.target.value);
            currentConfig[key] = parsed;
            customVariables[key] = parsed;
        } catch {
            currentConfig[key] = e.target.value;
            customVariables[key] = e.target.value;
        }
    });
    container.appendChild(text);
}

return container;
```

}

// Download configuration
function downloadConfig() {
const dataStr = JSON.stringify(currentConfig, null, 2);
const dataBlob = new Blob([dataStr], { type: ‘application/json’ });

```
const url = URL.createObjectURL(dataBlob);
const link = document.createElement('a');
link.href = url;
link.download = '_global_variables-mycobfig.json';
document.body.appendChild(link);
link.click();
document.body.removeChild(link);
URL.revokeObjectURL(url);

alert('✅ Config file downloaded!');
```

}

// Reset to default configuration
function resetToDefaults() {
if (confirm(‘Are you sure you want to reset to the sample configuration? This will overwrite your current settings.’)) {
currentConfig = {…defaultConfig};
customVariables = {};
renderConfigEditor();
renderCustomVariables();
alert(‘✅ Reset to sample configuration!’);
}
}

// Toggle raw JSON editor
function toggleRawJson() {
const rawContainer = document.getElementById(‘rawJsonContainer’);
const rawEditor = document.getElementById(‘rawJsonEditor’);

```
if (rawContainer.style.display === 'none') {
    rawContainer.style.display = 'block';
    rawEditor.value = JSON.stringify(currentConfig, null, 2);
} else {
    rawContainer.style.display = 'none';
}
```

}

// Apply changes from raw JSON editor
function applyRawJson() {
const rawEditor = document.getElementById(‘rawJsonEditor’);
try {
const parsed = JSON.parse(rawEditor.value);
currentConfig = parsed;
identifyCustomVariables();
renderConfigEditor();
renderCustomVariables();
alert(‘✅ Changes applied from raw JSON!’);
} catch (error) {
alert(‘❌ Invalid JSON! Please check your syntax.’);
console.error(‘JSON parse error:’, error);
}
}
