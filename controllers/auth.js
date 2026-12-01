const { loginService } = require('../services/auth');
const { encodeId } = require('../utils/hashid');

const login = async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ status: 'error', message: 'Email dan password wajib diisi.' });
        }

        const result = await loginService(email, password);

        return res.status(200).json({
            status: 'success',
            message: 'Login berhasil',
            token: result.token,
            data: {
                ...result.employee,
                id: encodeId(result.employee.id) // Ubah ID jadi hash yang bersih
            }
        });
    } catch (error) {
        return res.status(401).json({ status: 'error', message: error.message });
    }
};

module.exports = { login };