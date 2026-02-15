import { LitElement, html, css } from 'lit';
import Konva from 'konva';
import { store } from '../state/editor-store.js';
import { GridLayer } from '../canvas/layers/grid-layer.js';
import { RoomLayer } from '../canvas/layers/room-layer.js';
import { DoorLayer } from '../canvas/layers/door-layer.js';
import { WindowLayer } from '../canvas/layers/window-layer.js';
import { EntityLayer } from '../canvas/layers/entity-layer.js';
import { RoomTool } from '../tools/room-tool.js';
import { SelectTool } from '../tools/select-tool.js';
import { DoorTool } from '../tools/door-tool.js';
import { WindowTool } from '../tools/window-tool.js';
import { EntityTool } from '../tools/entity-tool.js';
import { history } from '../state/history.js';

export class EditorCanvas extends LitElement {
  static styles = css`
    :host { display: block; width: 100%; height: 100%; position: relative; }
    #canvas-container { width: 100%; height: 100%; background: #1a1a1a; }
  `;
  
  render() {
    // Use light DOM for Konva canvas (events don't work in Shadow DOM)
    return html`<div id="canvas-container"></div>`;
  }
  
  firstUpdated() {
    const container = this.renderRoot.getElementById('canvas-container');
    
    // Create stage
    this.stage = new Konva.Stage({
      container: container,
      width: container.clientWidth,
      height: container.clientHeight,
      draggable: false
    });
    
    // Base layer
    this.layer = new Konva.Layer();
    this.stage.add(this.layer);
    
    // Create layers (order: grid, rooms, doors, windows, entities, then handles on top)
    this.gridLayer = new GridLayer(this.stage);
    this.roomLayer = new RoomLayer(this.stage);
    this.doorLayer = new DoorLayer(this.stage);
    this.windowLayer = new WindowLayer(this.stage);
    this.entityLayer = new EntityLayer(this.stage);
    this.handlesLayer = new Konva.Layer();
    this.stage.add(this.handlesLayer);
    this.roomLayer.setHandlesLayer(this.handlesLayer);
    
    // Create tools
    this.roomTool = new RoomTool(this.stage, this.layer);
    this.selectTool = new SelectTool(this.stage, this.layer);
    this.doorTool = new DoorTool(this.stage, this.layer);
    this.windowTool = new WindowTool(this.stage, this.layer);
    this.entityTool = new EntityTool(this.stage, this.layer);
    
    // Activate default tool
    this.selectTool.activate();
    
    // Listen for tool changes
    store.addEventListener('change', (e) => {
      if (e.detail.type === 'ui') {
        this.switchTool(store.getState().ui.activeTool);
      }
    });
    
    // Push initial history state
    history.pushState(store.getState().config);
    
    // Listen for config changes to push history
    let lastConfig = JSON.stringify(store.getState().config);
    store.addEventListener('change', (e) => {
      if (e.detail.type === 'config') {
        const newConfig = JSON.stringify(store.getState().config);
        if (newConfig !== lastConfig) {
          history.pushState(store.getState().config);
          lastConfig = newConfig;
        }
      }
    });
    
    // Zoom with scroll
    container.addEventListener('wheel', (e) => {
      e.preventDefault();
      const scaleBy = 1.1;
      const oldScale = this.stage.scaleX();
      const newScale = e.deltaY < 0 ? oldScale * scaleBy : oldScale / scaleBy;
      if (newScale >= 0.1 && newScale <= 5) {
        this.stage.scale({ x: newScale, y: newScale });
        store.setUI({ zoom: newScale });
        this.stage.batchDraw();
      }
    });
    
    // Pan with middle mouse or space+drag
    let isPanning = false;
    let lastPos = null;
    
    this.stage.on('mousedown', (e) => {
      if (e.evt.button === 1 || (e.evt.button === 0 && e.evt.spaceKey)) {
        isPanning = true;
        lastPos = { x: e.evt.clientX, y: e.evt.clientY };
        container.style.cursor = 'grabbing';
      }
    });
    
    this.stage.on('mousemove', (e) => {
      if (isPanning && lastPos) {
        const dx = e.evt.clientX - lastPos.x;
        const dy = e.evt.clientY - lastPos.y;
        this.stage.x(this.stage.x() + dx);
        this.stage.y(this.stage.y() + dy);
        lastPos = { x: e.evt.clientX, y: e.evt.clientY };
        store.setUI({ pan: { x: this.stage.x(), y: this.stage.y() } });
        this.stage.batchDraw();
      }
    });
    
    this.stage.on('mouseup', () => {
      isPanning = false;
      container.style.cursor = 'default';
    });
    
    // Resize handler
    window.addEventListener('resize', () => {
      this.stage.width(container.clientWidth);
      this.stage.height(container.clientHeight);
      this.stage.batchDraw();
    });
  }
  
  switchTool(toolName) {
    // Deactivate all tools
    this.roomTool.deactivate();
    this.selectTool.deactivate();
    this.doorTool.deactivate();
    this.windowTool.deactivate();
    this.entityTool.deactivate();
    
    // Activate selected tool
    switch(toolName) {
      case 'room':
        this.roomTool.activate();
        break;
      case 'door':
        this.doorTool.activate();
        break;
      case 'window':
        this.windowTool.activate();
        break;
      case 'entity':
        this.entityTool.activate();
        break;
      case 'select':
      default:
        this.selectTool.activate();
        break;
    }
  }
}
customElements.define('editor-canvas', EditorCanvas);
