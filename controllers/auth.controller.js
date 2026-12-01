const jwt = require('jsonwebtoken');
const { Op } = require('sequelize');
const { User, ActivityLog } = require('../models');

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_key_change_me';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

const login = async (req, res, next) => {
    try {
        const { identifier, email, username, password } = req.body;
        const loginId = String(identifier || email || username || '').trim();

        if (!loginId || !password) {
            return res.status(400).json({
                status: 'error',
                message: 'Username/email dan password wajib diisi.'
            });
        }

        const user = await User.unscoped().findOne({
            where: {
                [Op.or]: [
                    { username: loginId },
                    { email: loginId }
                ]
            }
        });

        if (!user) {
            return res.status(401).json({
                status: 'error',
                message: 'Akun tidak ditemukan atau kredensial salah.'
            });
        }

        if (user.is_active === 0 || user.is_active === false) {
            return res.status(403).json({
                status: 'error',
                message: 'Akun tidak aktif.'
            });
        }

        const storedPassword = String(user.password || user.password_hash || '');

        if (!storedPassword) {
            return res.status(500).json({
                status: 'error',
                message: 'Password di database kosong atau nama kolom tidak cocok.'
            });
        }

        let isPasswordValid = false;
        if (storedPassword.startsWith('$2a$') || storedPassword.startsWith('$2b$')) {
            const bcrypt = require('bcryptjs');
            isPasswordValid = await bcrypt.compare(String(password), storedPassword);
        } else {
            isPasswordValid = String(password) === storedPassword;
        }

        if (!isPasswordValid) {
            return res.status(401).json({
                status: 'error',
                message: 'Password salah.'
            });
        }

        const token = jwt.sign(
            {
                id: user.id,
                username: user.username,
                email: user.email,
                role: user.role
            },
            JWT_SECRET,
            { expiresIn: JWT_EXPIRES_IN }
        );

        if (ActivityLog) {
            await ActivityLog.create({
                actor_id: user.id,
                action: 'LOGIN',
                table_name: 'users',
                record_id: user.id,
                old_values: null,
                new_values: {
                    id: user.id,
                    username: user.username,
                    role: user.role
                },
                ip_address: req.ip || req.headers['x-forwarded-for'] || null,
                user_agent: req.headers['user-agent'] || null
            });
        }

        return res.status(200).json({
            status: 'success',
            message: 'Login berhasil.',
            data: {
                token,
                expires_in: JWT_EXPIRES_IN,
                user: {
                    id: user.id,
                    name: user.name,
                    username: user.username,
                    email: user.email,
                    role: user.role
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

const me = async (req, res, next) => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            return res.status(401).json({
                status: 'error',
                message: 'User tidak terautentikasi.'
            });
        }

        const user = await User.findByPk(userId, {
            attributes: ['id', 'name', 'username', 'email', 'role', 'is_active', 'created_at', 'updated_at']
        });

        if (!user) {
            return res.status(404).json({
                status: 'error',
                message: 'Data user tidak ditemukan.'
            });
        }

        return res.status(200).json({
            status: 'success',
            data: user
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    login,
    me
};