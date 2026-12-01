const crypto = require('crypto');
const { Op } = require('sequelize');
const { sequelize, Region } = require('../models');

const ACTOR_ID = process.env.SEED_ACTOR_ID || '724d0b29-8be2-4317-82db-eeffef006c73';
const TARGET_DISTRICT_CODE = process.env.TARGET_DISTRICT_CODE || null;
const TARGET_REGENCY_CODE = process.env.TARGET_REGENCY_CODE || null;
const BASE_URL = 'https://api.kodewilayah.web.id';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const seedVillagesJabar = async () => {
    try {
        const whereCondition = {
            level: 'DISTRICT',
            code: { [Op.like]: '32%' }
        };

        if (TARGET_DISTRICT_CODE) {
            whereCondition.code = TARGET_DISTRICT_CODE;
        } else if (TARGET_REGENCY_CODE) {
            const regency = await Region.findOne({
                where: { code: TARGET_REGENCY_CODE, level: 'REGENCY' }
            });
            if (!regency) {
                throw new Error(`REGENCY dengan code "${TARGET_REGENCY_CODE}" tidak ditemukan.`);
            }
            whereCondition.parent_id = regency.id;
        }

        const districts = await Region.findAll({
            where: whereCondition,
            order: [['code', 'ASC']]
        });

        if (districts.length === 0) {
            throw new Error('Data DISTRICT Jawa Barat tidak ditemukan. Jalankan seeder district dulu.');
        }

        console.log(`Memulai proses seed VILLAGE untuk ${districts.length} Kecamatan...\n`);

        let grandTotalInserted = 0;
        let grandTotalSkipped = 0;

        for (let i = 0; i < districts.length; i++) {
            const district = districts[i];
            const url = `${BASE_URL}/villages/${encodeURIComponent(district.code)}`;
            const response = await fetch(url);

            if (!response.ok) {
                console.error(`[${i + 1}/${districts.length}] [GAGAL FETCH] ${district.name} (${district.code}) -> HTTP ${response.status}`);
                continue;
            }

            const payload = await response.json();
            const rawList = Array.isArray(payload) ? payload : (payload.data || []);

            if (!Array.isArray(rawList) || rawList.length === 0) {
                console.warn(`[${i + 1}/${districts.length}] [KOSONG] ${district.name} (${district.code})`);
                continue;
            }

            const transaction = await sequelize.transaction();
            let insertedInDistrict = 0;
            let skippedInDistrict = 0;

            try {
                for (const item of rawList) {
                    const rawCode = String(item.code || item.id || item.kode || '').trim();
                    const rawName = String(item.name || item.nama || '').trim();

                    if (!rawCode || !rawName) continue;

                    const existing = await Region.findOne({
                        where: {
                            code: rawCode,
                            level: 'VILLAGE',
                            parent_id: district.id
                        },
                        transaction
                    });

                    if (existing) {
                        skippedInDistrict += 1;
                        continue;
                    }

                    await Region.create(
                        {
                            id: crypto.randomUUID(),
                            code: rawCode,
                            parent_id: district.id,
                            level: 'VILLAGE',
                            name: rawName
                        },
                        {
                            transaction,
                            auditCtx: {
                                actorId: ACTOR_ID,
                                meta: {
                                    ipAddress: '127.0.0.1',
                                    userAgent: 'seeders/village.32.seeder.js'
                                }
                            }
                        }
                    );

                    insertedInDistrict += 1;
                }

                await transaction.commit();
                grandTotalInserted += insertedInDistrict;
                grandTotalSkipped += skippedInDistrict;

                console.log(`[${i + 1}/${districts.length}] [OK] ${district.name} (${district.code}) -> +${insertedInDistrict} baru, ${skippedInDistrict} skip`);
            } catch (err) {
                await transaction.rollback();
                console.error(`[${i + 1}/${districts.length}] [ERROR DB] ${district.name} (${district.code}):`, err.message);
            }

            // Jeda 150ms agar aman dari rate limit API publik
            await sleep(150);
        }

        console.log(`\n========================================`);
        console.log(`SELESAI SEED VILLAGE JAWA BARAT!`);
        console.log(`Total Baru Masuk : ${grandTotalInserted}`);
        console.log(`Total Di-skip    : ${grandTotalSkipped}`);
        console.log(`========================================`);
    } catch (error) {
        console.error('Fatal Error Seed Village:', error.message);
        process.exit(1);
    }
};

if (require.main === module) {
    seedVillagesJabar().then(() => process.exit(0));
}

module.exports = seedVillagesJabar;