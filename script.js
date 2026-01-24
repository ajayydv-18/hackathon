class DesignEditor {
    constructor() {
        this.canvas = document.getElementById('canvas');
        this.propPanel = document.getElementById('properties-panel');
        this.layersList = document.getElementById('layers-list');
        this.elements = [];
        this.selectedId = null;
        this.isDragging = this.isResizing = this.isRotating = false;
        this.dragOffset = { x: 0, y: 0 };
        this.dragElement = null;
        this.initEvents();
    }

    initEvents() {
        this.canvas.addEventListener('mousedown', (e) => this.handleMouseDown(e));
        window.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        window.addEventListener('mouseup', () => this.handleMouseUp());
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Delete' && this.selectedId) this.deleteElement(this.selectedId);
        });
    }

    addShape(type) {
        const id = Date.now();
        const config = {
            id, type, x: 50, y: 50, width: 100, height: 100, rotation: 0,
            bg: '#ffffff', border: '#000000', borderWidth: 2, radius: type === 'circle' ? 50 : 0
        };
        this.elements.push(config);
        this.renderElement(config);
        this.selectElement(id);
    }

    addText() {
        const id = Date.now();
        const config = {
            id, type: 'text', x: 100, y: 100, width: 200, height: 60, rotation: 0,
            text: 'Double click to edit', color: '#000000', fontSize: 18, bg: 'transparent', border: 'transparent', borderWidth: 0
        };
        this.elements.push(config);
        this.renderElement(config);
        this.selectElement(id);
    }

    renderElement(data) {
        const el = document.createElement('div');
        el.className = 'element';
        el.id = `el-${data.id}`;
        el.dataset.id = data.id;
        el.innerHTML = `<div class="handle resizer"></div><div class="handle rotator"></div>`;
        this.applyStyles(el, data);
        if (data.type === 'text') {
            el.innerHTML += `<span>${data.text}</span>`;
            el.addEventListener('dblclick', (e) => { e.stopPropagation(); this.enableInlineEdit(data.id, el); });
        }
        this.canvas.appendChild(el);
        this.updateLayers();
    }

    applyStyles(domEl, data) {
        domEl.style.transform = `translate(${data.x}px, ${data.y}px) rotate(${data.rotation || 0}deg)`;
        domEl.style.width = `${data.width}px`;
        domEl.style.height = `${data.height}px`;
        domEl.style.backgroundColor = data.bg;
        domEl.style.border = `${data.borderWidth}px solid ${data.border}`;
        domEl.style.borderRadius = `${data.radius}%`;
        if (data.type === 'text') {
            domEl.style.color = data.color;
            domEl.style.fontSize = `${data.fontSize}px`;
        }
    }

    handleMouseDown(e) {
        const target = e.target.closest('.element');
        if (e.target.classList.contains('resizer')) { this.isResizing = true; this.dragElement = target; return; }
        if (e.target.classList.contains('rotator')) { this.isRotating = true; this.dragElement = target; return; }
        if (!target) { this.selectedId = null; this.renderSelection(); this.renderProperties(); return; }
        this.selectElement(parseInt(target.dataset.id));
        if (target.classList.contains('editing')) return;
        this.isDragging = true;
        this.dragElement = target;
        const rect = target.getBoundingClientRect();
        this.dragOffset = { x: e.clientX - rect.left, y: e.clientY - rect.top };
        e.preventDefault();
    }

    handleMouseMove(e) {
        if (!this.dragElement) return;
        const data = this.elements.find(el => el.id === parseInt(this.dragElement.dataset.id));
        const canvasRect = this.canvas.getBoundingClientRect();

        if (this.isDragging) {
            data.x = e.clientX - canvasRect.left - this.dragOffset.x;
            data.y = e.clientY - canvasRect.top - this.dragOffset.y;
        } else if (this.isResizing) {
            const rect = this.dragElement.getBoundingClientRect();
            data.width = Math.max(20, e.clientX - rect.left);
            data.height = Math.max(20, e.clientY - rect.top);
        } else if (this.isRotating) {
            const rect = this.dragElement.getBoundingClientRect();
            const angle = Math.atan2(e.clientY - (rect.top + rect.height/2), e.clientX - (rect.left + rect.width/2));
            data.rotation = angle * (180 / Math.PI) + 90;
        }
        this.applyStyles(this.dragElement, data);
        this.renderProperties();
    }

    handleMouseUp() { this.isDragging = this.isResizing = this.isRotating = false; this.dragElement = null; }

    selectElement(id) { this.selectedId = id; this.renderSelection(); this.renderProperties(); this.updateLayers(); }

    renderSelection() {
        document.querySelectorAll('.element').forEach(el => el.classList.toggle('selected', parseInt(el.dataset.id) === this.selectedId));
    }

    enableInlineEdit(id, domEl) {
        const data = this.elements.find(el => el.id === id);
        domEl.classList.add('editing');
        const textarea = document.createElement('textarea');
        textarea.value = data.text;
        domEl.querySelector('span').remove();
        domEl.appendChild(textarea);
        textarea.focus();
        textarea.onblur = () => {
            data.text = textarea.value;
            domEl.classList.remove('editing');
            textarea.remove();
            domEl.innerHTML += `<span>${data.text}</span>`;
            this.renderProperties();
        };
    }

    renderProperties() {
        if (!this.selectedId) { this.propPanel.innerHTML = '<div style="text-align:center;padding:20px;color:#999">No Selection</div>'; return; }
        const data = this.elements.find(el => el.id === this.selectedId);
        const createInput = (label, key, type) => `<div class="prop-row"><label class="prop-label">${label}</label>
            <input class="prop-input" type="${type}" value="${data[key]}" oninput="editor.updateProperty(${data.id},'${key}',this.value)"></div>`;
        
        let html = `<div class="grid-2">${createInput('X','x','number')}${createInput('Y','y','number')}${createInput('W','width','number')}${createInput('H','height','number')}</div>`;
        html += createInput('Rotation','rotation','number');
        if(data.type === 'text') html += createInput('Font Size','fontSize','number') + createInput('Color','color','color');
        else html += createInput('BG','bg','color') + createInput('Radius %','radius','range');
        
        html += `<button class="btn-danger" onclick="editor.deleteElement(${data.id})">Delete</button>`;
        this.propPanel.innerHTML = html;
    }

    updateProperty(id, key, value) {
        const data = this.elements.find(el => el.id === id);
        data[key] = isNaN(value) || value.toString().startsWith('#') ? value : parseFloat(value);
        this.applyStyles(document.getElementById(`el-${id}`), data);
        if(key === 'text') document.getElementById(`el-${id}`).querySelector('span').innerText = value;
    }

    updateLayers() {
        this.layersList.innerHTML = '';
        this.elements.slice().reverse().forEach(el => {
            const div = document.createElement('div');
            div.className = `layer-item ${el.id === this.selectedId ? 'active' : ''}`;
            div.innerText = `${el.type} #${el.id.toString().slice(-4)}`;
            div.onclick = () => this.selectElement(el.id);
            this.layersList.appendChild(div);
        });
    }

    deleteElement(id) {
        document.getElementById(`el-${id}`).remove();
        this.elements = this.elements.filter(el => el.id !== id);
        this.selectedId = null;
        this.renderProperties();
        this.updateLayers();
    }

    exportJSON() {
        const blob = new Blob([JSON.stringify(this.elements, null, 2)], {type: 'application/json'});
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'design.json';
        a.click();
    }

    exportHTML() {
        // Clone the canvas and remove handles/selection for export
        const canvasClone = this.canvas.cloneNode(true);
        canvasClone.querySelectorAll('.handle').forEach(h => h.remove());
        canvasClone.style.backgroundImage = 'none';
        canvasClone.style.boxShadow = 'none';
        
        const htmlContent = `
<!DOCTYPE html>
<html>
<head>
    <style>
        body { background: #f0f0f0; display: flex; justify-content: center; padding: 50px; font-family: sans-serif; }
        .canvas { position: relative; width: 800px; height: 600px; background: white; overflow: hidden; }
        .element { position: absolute; display: flex; justify-content: center; align-items: center; box-sizing: border-box; }
    </style>
</head>
<body>
    <div class="canvas">${canvasClone.innerHTML}</div>
</body>
</html>`;
        const blob = new Blob([htmlContent], {type: 'text/html'});
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'design.html';
        a.click();
    }

    loadJSON(input) {
        const reader = new FileReader();
        reader.onload = (e) => {
            this.canvas.innerHTML = '';
            this.elements = JSON.parse(e.target.result);
            this.elements.forEach(item => this.renderElement(item));
        };
        reader.readAsText(input.files[0]);
    }

    toggleGrid(checkbox) {
        this.canvas.style.backgroundImage = checkbox.checked ? 'linear-gradient(#e5e5e5 1px, transparent 1px), linear-gradient(90deg, #e5e5e5 1px, transparent 1px)' : 'none';
    }
}

const editor = new DesignEditor();