const crypto = require('crypto');
const { sequelize, Region } = require('../models');

const ACTOR_ID = process.env.SEED_ACTOR_ID || null;

const seedProvinceJabar = async () => {
    const transaction = await sequelize.transaction();

    try {
        const code = '32';
        const level = 'PROVINCE';
        const name = 'Jawa Barat';

        const existing = await Region.findOne({
            where: { code, level },
            transaction
        });

        if (existing) {
            console.log(`Provinsi ${name} (${code}) sudah ada dengan ID: ${existing.id}`);
            await transaction.commit();
            return existing;
        }

        const created = await Region.create(
            {
                id: crypto.randomUUID(),
                code,
                parent_id: null,
                level,
                name
            },
            {
                transaction,
                auditCtx: {
                    actorId: ACTOR_ID,
                    meta: {
                        ipAddress: '127.0.0.1',
                        userAgent: 'seeders/province.32.seeder.js'
                    }
                }
            }
        );

        await transaction.commit();
        console.log(`Berhasil input Provinsi ${name} (${code}) dengan ID: ${created.id}`);
        return created;
    } catch (error) {
        await transaction.rollback();
        console.error('Gagal input Provinsi Jawa Barat:', error.message);
        process.exit(1);
    }
};

if (require.main === module) {
    seedProvinceJabar().then(() => process.exit(0));
}

module.exports = seedProvinceJabar;