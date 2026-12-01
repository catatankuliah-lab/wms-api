const crypto = require('crypto');
const { sequelize, Region } = require('../models');

const ACTOR_ID = process.env.SEED_ACTOR_ID || null;
const PROVINCE_CODE = '32';
const API_URL = `https://api.kodewilayah.web.id/regencies/${PROVINCE_CODE}`;

const seedRegenciesJabar = async () => {
    const transaction = await sequelize.transaction();

    try {
        // 1. Cari data Provinsi Jawa Barat (code: '32') di tabel regions
        const province = await Region.findOne({
            where: {
                code: PROVINCE_CODE,
                level: 'PROVINCE'
            },
            transaction
        });

        if (!province) {
            throw new Error(`Data PROVINCE dengan code "${PROVINCE_CODE}" belum ada. Jalankan province.32.seeder.js dulu.`);
        }

        // 2. Fetch data kabupaten/kota Jawa Barat dari API
        const response = await fetch(API_URL);
        if (!response.ok) {
            throw new Error(`Gagal mengambil data dari ${API_URL} (HTTP ${response.status}).`);
        }

        const payload = await response.json();
        const rawList = Array.isArray(payload) ? payload : (payload.data || []);

        if (!Array.isArray(rawList) || rawList.length === 0) {
            throw new Error('Response API kodewilayah kosong atau format tidak dikenali.');
        }

        let insertedCount = 0;
        let skippedCount = 0;

        for (const item of rawList) {
            const rawCode = String(item.code || item.id || item.kode || '').trim();
            const rawName = String(item.name || item.nama || '').trim();

            if (!rawCode || !rawName) continue;

            const existing = await Region.findOne({
                where: {
                    code: rawCode,
                    level: 'REGENCY'
                },
                transaction
            });

            if (existing) {
                skippedCount += 1;
                continue;
            }

            await Region.create(
                {
                    id: crypto.randomUUID(),
                    code: rawCode,
                    parent_id: province.id,
                    level: 'REGENCY',
                    name: rawName
                },
                {
                    transaction,
                    auditCtx: {
                        actorId: ACTOR_ID,
                        meta: {
                            ipAddress: '127.0.0.1',
                            userAgent: 'seeders/regency.32.seeder.js'
                        }
                    }
                }
            );

            insertedCount += 1;
        }

        await transaction.commit();
        console.log(`Berhasil seed REGENCY Jawa Barat! Inserted: ${insertedCount}, Skipped: ${skippedCount}`);
    } catch (error) {
        await transaction.rollback();
        console.error('Gagal seed REGENCY Jawa Barat:', error.message);
        process.exit(1);
    }
};

if (require.main === module) {
    seedRegenciesJabar().then(() => process.exit(0));
}

module.exports = seedRegenciesJabar;