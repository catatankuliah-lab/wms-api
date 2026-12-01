const crypto = require('crypto');
const { Op } = require('sequelize');
const { sequelize, Region } = require('../models');

const ACTOR_ID = process.env.SEED_ACTOR_ID || null;
const TARGET_REGENCY_CODE = process.env.TARGET_REGENCY_CODE || null; // Opsional jika mau tes 1 kab/kota dulu
const BASE_URL = 'https://api.kodewilayah.web.id';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const seedDistrictsJabar = async () => {
    try {
        // 1. Ambil semua Kabupaten/Kota (REGENCY) di Jawa Barat dari DB
        const whereCondition = {
            level: 'REGENCY',
            code: { [Op.like]: '32%' }
        };

        if (TARGET_REGENCY_CODE) {
            whereCondition.code = TARGET_REGENCY_CODE;
        }

        const regencies = await Region.findAll({
            where: whereCondition,
            order: [['code', 'ASC']]
        });

        if (regencies.length === 0) {
            throw new Error('Data REGENCY Jawa Barat tidak ditemukan di tabel regions. Jalankan seeder regency dulu.');
        }

        console.log(`Memulai proses seed DISTRICT untuk ${regencies.length} Kabupaten/Kota...\n`);

        let grandTotalInserted = 0;
        let grandTotalSkipped = 0;

        // 2. Loop setiap Kabupaten/Kota
        for (const regency of regencies) {
            const url = `${BASE_URL}/districts/${encodeURIComponent(regency.code)}`;
            const response = await fetch(url);

            if (!response.ok) {
                console.error(`[GAGAL FETCH] ${regency.name} (${regency.code}) -> HTTP ${response.status}`);
                continue;
            }

            const payload = await response.json();
            const rawList = Array.isArray(payload) ? payload : (payload.data || []);

            if (!Array.isArray(rawList) || rawList.length === 0) {
                console.warn(`[KOSONG] Tidak ada data kecamatan untuk ${regency.name} (${regency.code})`);
                continue;
            }

            // Gunakan transaction per kabupaten/kota agar aman jika koneksi terputus di tengah jalan
            const transaction = await sequelize.transaction();
            let insertedInRegency = 0;
            let skippedInRegency = 0;

            try {
                for (const item of rawList) {
                    const rawCode = String(item.code || item.id || item.kode || '').trim();
                    const rawName = String(item.name || item.nama || '').trim();

                    if (!rawCode || !rawName) continue;

                    const existing = await Region.findOne({
                        where: {
                            code: rawCode,
                            level: 'DISTRICT'
                        },
                        transaction
                    });

                    if (existing) {
                        skippedInRegency += 1;
                        continue;
                    }

                    await Region.create(
                        {
                            id: crypto.randomUUID(),
                            code: rawCode,
                            parent_id: regency.id, // Otomatis nyambung ke UUID Kab/Kota induknya
                            level: 'DISTRICT',
                            name: rawName
                        },
                        {
                            transaction,
                            auditCtx: {
                                actorId: ACTOR_ID,
                                meta: {
                                    ipAddress: '127.0.0.1',
                                    userAgent: 'seeders/district.32.seeder.js'
                                }
                            }
                        }
                    );

                    insertedInRegency += 1;
                }

                await transaction.commit();
                grandTotalInserted += insertedInRegency;
                grandTotalSkipped += skippedInRegency;

                console.log(`[OK] ${regency.name} (${regency.code}) -> +${insertedInRegency} baru, ${skippedInRegency} skip`);
            } catch (err) {
                await transaction.rollback();
                console.error(`[ERROR DB] ${regency.name} (${regency.code}):`, err.message);
            }

            // Jeda 200ms agar tidak terkena rate-limit dari server API publik
            await sleep(200);
        }

        console.log(`\n========================================`);
        console.log(`SELESAI SEED DISTRICT JAWA BARAT!`);
        console.log(`Total Baru Masuk : ${grandTotalInserted}`);
        console.log(`Total Di-skip    : ${grandTotalSkipped}`);
        console.log(`========================================`);
    } catch (error) {
        console.error('Fatal Error Seed District:', error.message);
        process.exit(1);
    }
};

if (require.main === module) {
    seedDistrictsJabar().then(() => process.exit(0));
}

module.exports = seedDistrictsJabar;