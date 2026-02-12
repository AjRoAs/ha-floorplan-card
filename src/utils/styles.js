export const CARD_STYLES = {
  card: {
    fontFamily: 'sans-serif',
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    background: 'var(--ha-card-background, #1c1c1c)',
    color: 'var(--primary-text-color, #fff)',
    borderRadius: '12px',
    overflow: 'hidden',
    boxShadow: 'var(--ha-card-box-shadow, none)',
  },
  header: {
    padding: '12px 16px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    background: 'rgba(0,0,0,0.2)',
    borderBottom: '1px solid var(--divider-color, #333)',
  },
  buttonGroup: {
    display: 'flex',
    background: 'rgba(255,255,255,0.1)',
    borderRadius: '6px',
    padding: '2px',
    gap: '2px'
  },
  button: {
    background: 'none',
    border: 'none',
    color: '#aaa',
    padding: '6px 12px',
    fontSize: '0.85rem',
    cursor: 'pointer',
    borderRadius: '4px',
    transition: 'all 0.2s',
  },
  activeButton: {
    background: 'var(--primary-color, #03a9f4)',
    color: 'white',
    fontWeight: '500'
  },
  detailsPanel: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    width: '300px',
    background: 'rgba(20, 20, 20, 0.95)',
    backdropFilter: 'blur(10px)',
    borderLeft: '1px solid #333',
    padding: '16px',
    zIndex: 10,
    display: 'flex',
    flexDirection: 'column',
    overflowY: 'auto'
  },
  closeButton: {
    background: 'transparent',
    border: 'none',
    color: '#fff',
    fontSize: '1.2rem',
    cursor: 'pointer'
  }
};
