const Hashids = require('hashids');
const hashids = new Hashids('hrms-secret-salt', 6); 

const encodeId = (id) => {
    if (!id) return null;
    return hashids.encode(id);
};

const decodeId = (hash) => {
    if (!hash) return null;
    
    // Trik: Kalau yang dikirim udah berupa angka atau string angka (buat ngetes lgsg di Postman), 
    // langsung balikin aja sebagai angka. Kalau berupa hash string, baru di-decode!
    if (typeof hash === 'number' || !isNaN(hash)) {
        return Number(hash);
    }

    const decoded = hashids.decode(hash);
    return decoded.length > 0 ? decoded[0] : null;
};

module.exports = { encodeId, decodeId };