import L from 'leaflet';

// Leaflet-Geoman memasang dirinya ke objek global window.L; impor modul ini sebelum Geoman.
(window as unknown as { L: typeof L }).L = L;

export default L;
