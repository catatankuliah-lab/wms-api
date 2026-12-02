const { Op } = require('sequelize');
const {
    sequelize,
    BastDocument,
    BastItem,
    InboundOrder,
    OutboundOrder,
    Stapel,
    WarehouseUnit,
    WarehouseComplex,
    BulogBranch,
    Counterparty,
    Commodity,
    PackagingType,
    User
} = require('../models');

const ALLOWED_BAST_TYPES = ['INBOUND_RECEIPT', 'OUTBOUND_DELIVERY', 'STOCK_HANDOVER'];
const ALLOWED_REFERENCE_TYPES = ['INBOUND_ORDER', 'OUTBOUND_ORDER', 'MANUAL'];
const ALLOWED_STATUSES = ['DRAFT', 'ISSUED', 'CANCELLED'];
const ALLOWED_APPROVAL_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'];
const ALLOWED_SORT_FIELDS = [
    'bast_number',
    'bast_type',
    'reference_type',
    'bast_date',
    'processed_at',
    'approved_at',
    'status',
    'approval_status',
    'created_at',
    'updated_at'
];

const createError = (message, statusCode = 400) => {
    const err = new Error(message);
    err.statusCode = statusCode;
    return err;
};

const parseDateOnly = (value, fieldLabel, allowNull = false) => {
    if (value === undefined || value === null || value === '') {
        if (allowNull) return null;
        throw createError(`${fieldLabel} wajib diisi.`, 400);
    }
    const str = String(value).trim().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) {
        throw createError(`Format ${fieldLabel} harus YYYY-MM-DD.`, 400);
    }
    const parsed = new Date(`${str}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime())) {
        throw createError(`Nilai ${fieldLabel} tidak valid.`, 400);
    }
    return str;
};

const parseDateTime = (value, fieldLabel, allowNull = false) => {
    if (value === undefined || value === null || value === '') {
        if (allowNull) return null;
        throw createError(`${fieldLabel} wajib diisi.`, 400);
    }
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
        throw createError(`Format ${fieldLabel} tidak valid.`, 400);
    }
    return parsed;
};

const parsePositiveInt = (value, fieldLabel) => {
    if (value === undefined || value === null || value === '') {
        throw createError(`${fieldLabel} wajib diisi.`, 400);
    }
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed <= 0) {
        throw createError(`Nilai ${fieldLabel} harus berupa bilangan bulat > 0.`, 400);
    }
    return parsed;
};

const parsePositiveDecimal = (value, fieldLabel) => {
    if (value === undefined || value === null || value === '') {
        throw createError(`${fieldLabel} wajib diisi.`, 400);
    }
    const parsed = Number(value);
    if (Number.isNaN(parsed) || parsed <= 0) {
        throw createError(`Nilai ${fieldLabel} harus berupa angka > 0.`, 400);
    }
    return Number(parsed.toFixed(2));
};

const toPublicDocUrl = (file) => {
    if (!file || !file.path) return null;
    const normalized = String(file.path).replace(/\\/g, '/');
    const idx = normalized.indexOf('/public/uploads/');
    if (idx !== -1) {
        return normalized.slice(idx + '/public'.length);
    }
    const uIdx = normalized.indexOf('/uploads/');
    if (uIdx !== -1) {
        return normalized.slice(uIdx);
    }
    return `/uploads/bast/${file.filename}`;
};

const generateBastNumber = () => {
    const now = new Date();
    const ym = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}`;
    const rand = String(Math.floor(1000 + Math.random() * 9000));
    return `BAST/BULOG-PP/${ym}/${rand}`;
};

const validateReference = async (referenceType, referenceId, transaction = null) => {
    const opts = transaction ? { transaction } : {};

    if (referenceType === 'MANUAL') {
        return null;
    }

    if (!referenceId) {
        throw createError(`ID referensi (reference_id) wajib diisi untuk reference_type "${referenceType}".`, 400);
    }

    if (referenceType === 'INBOUND_ORDER') {
        const inbound = await InboundOrder.findByPk(referenceId, opts);
        if (!inbound) {
            throw createError('Dokumen Inbound referensi (reference_id) tidak ditemukan.', 400);
        }
        return referenceId;
    }

    if (referenceType === 'OUTBOUND_ORDER') {
        const outbound = await OutboundOrder.findByPk(referenceId, opts);
        if (!outbound) {
            throw createError('Dokumen Outbound / DO referensi (reference_id) tidak ditemukan.', 400);
        }
        return referenceId;
    }

    return null;
};

const validateHeaderForeignKeys = async ({
    bulog_branch_id,
    complex_id,
    warehouse_unit_id,
    counterparty_id,
    processed_by,
    reference_type,
    reference_id
}, transaction = null) => {
    const opts = transaction ? { transaction } : {};

    const [branch, complex, unit, counterparty, processor] = await Promise.all([
        BulogBranch.findByPk(bulog_branch_id, opts),
        WarehouseComplex.findByPk(complex_id, opts),
        WarehouseUnit.findByPk(warehouse_unit_id, opts),
        Counterparty.findByPk(counterparty_id, opts),
        User.findByPk(processed_by, opts)
    ]);

    if (!branch) throw createError('Kancab BULOG (bulog_branch_id) tidak ditemukan.', 400);
    if (!complex) throw createError('Kompleks pergudangan (complex_id) tidak ditemukan.', 400);
    if (!unit) throw createError('Unit gudang (warehouse_unit_id) tidak ditemukan.', 400);

    if (unit.complex_id !== complex.id) {
        throw createError('Unit gudang tidak termasuk dalam kompleks yang dipilih.', 400);
    }

    if (!counterparty) throw createError('Rekanan (counterparty_id) tidak ditemukan.', 400);
    if (!processor) throw createError('Petugas penyusun BAST (processed_by) tidak ditemukan.', 400);

    await validateReference(reference_type, reference_id, transaction);
};

const normalizeAndValidateItems = async (items, transaction = null) => {
    if (!Array.isArray(items) || items.length === 0) {
        throw createError('Minimal harus ada 1 item barang (items) pada dokumen BAST.', 400);
    }

    const opts = transaction ? { transaction } : {};
    const normalized = [];

    for (let i = 0; i < items.length; i += 1) {
        const raw = items[i] || {};
        const rowNum = i + 1;

        if (!raw.stapel_id) throw createError(`Item ke-${rowNum}: stapel (stapel_id) wajib diisi.`, 400);
        if (!raw.commodity_id) throw createError(`Item ke-${rowNum}: komoditi (commodity_id) wajib diisi.`, 400);
        if (!raw.packaging_type_id) throw createError(`Item ke-${rowNum}: jenis kemasan (packaging_type_id) wajib diisi.`, 400);

        const [stapel, commodity, packagingType] = await Promise.all([
            Stapel.findByPk(raw.stapel_id, opts),
            Commodity.findByPk(raw.commodity_id, opts),
            PackagingType.findByPk(raw.packaging_type_id, opts)
        ]);

        if (!stapel) throw createError(`Item ke-${rowNum}: stapel (stapel_id) tidak ditemukan.`, 400);
        if (!commodity) throw createError(`Item ke-${rowNum}: komoditi (commodity_id) tidak ditemukan.`, 400);
        if (!packagingType) throw createError(`Item ke-${rowNum}: jenis kemasan (packaging_type_id) tidak ditemukan.`, 400);

        const qtyBags = parsePositiveInt(raw.qty_bags, `Item ke-${rowNum}: jumlah kemasan (qty_bags)`);
        const netWeightKg = parsePositiveDecimal(raw.net_weight_kg, `Item ke-${rowNum}: berat bersih (net_weight_kg)`);

        normalized.push({
            stapel_id: raw.stapel_id,
            commodity_id: raw.commodity_id,
            packaging_type_id: raw.packaging_type_id,
            qty_bags: qtyBags,
            net_weight_kg: netWeightKg,
            remarks: raw.remarks !== undefined && raw.remarks !== null && String(raw.remarks).trim() !== ''
                ? String(raw.remarks).trim()
                : null
        });
    }

    return normalized;
};

const getBastIncludeOptions = ({ stapelId = null, commodityId = null } = {}) => {
    const itemInclude = {
        model: BastItem,
        as: 'items',
        include: [
            {
                model: Stapel,
                as: 'stapel',
                attributes: ['id', 'code', 'name', 'zone_id', 'status']
            },
            {
                model: Commodity,
                as: 'commodity',
                attributes: ['id', 'code', 'name', 'category', 'base_unit']
            },
            {
                model: PackagingType,
                as: 'packagingType',
                attributes: ['id', 'code', 'name', 'weight_kg']
            }
        ]
    };

    const itemWhere = {};
    if (stapelId) itemWhere.stapel_id = stapelId;
    if (commodityId) itemWhere.commodity_id = commodityId;

    if (Object.keys(itemWhere).length > 0) {
        itemInclude.where = itemWhere;
        itemInclude.required = true;
    }

    return [
        {
            model: BulogBranch,
            as: 'bulogBranch',
            attributes: ['id', 'code', 'name', 'region_id']
        },
        {
            model: WarehouseComplex,
            as: 'complex',
            attributes: ['id', 'code', 'name', 'status']
        },
        {
            model: WarehouseUnit,
            as: 'warehouseUnit',
            attributes: ['id', 'code', 'name', 'complex_id', 'status']
        },
        {
            model: Counterparty,
            as: 'counterparty',
            attributes: ['id', 'code', 'name', 'type', 'npwp']
        },
        {
            model: User,
            as: 'processor',
            attributes: ['id', 'name', 'username', 'email', 'role']
        },
        {
            model: User,
            as: 'approver',
            attributes: ['id', 'name', 'username', 'email', 'role']
        },
        {
            model: User,
            as: 'docUploader',
            attributes: ['id', 'name', 'username', 'email', 'role']
        },
        itemInclude
    ];
};

const createBastDocumentService = async (payload, auditCtx = {}) => {
    const bastNumber = payload.bast_number && String(payload.bast_number).trim() !== ''
        ? String(payload.bast_number).trim().toUpperCase()
        : generateBastNumber();

    const bastType = String(payload.bast_type || '').trim().toUpperCase();
    const referenceType = String(payload.reference_type || 'MANUAL').trim().toUpperCase();
    const handedOverByName = String(payload.handed_over_by_name || '').trim();
    const receivedByName = String(payload.received_by_name || '').trim();

    if (!ALLOWED_BAST_TYPES.includes(bastType)) {
        throw createError(
            `Jenis BAST (bast_type) wajib diisi dan harus salah satu dari: ${ALLOWED_BAST_TYPES.join(', ')}.`,
            400
        );
    }
    if (!ALLOWED_REFERENCE_TYPES.includes(referenceType)) {
        throw createError(
            `Jenis referensi (reference_type) harus salah satu dari: ${ALLOWED_REFERENCE_TYPES.join(', ')}.`,
            400
        );
    }
    if (!payload.bulog_branch_id) throw createError('Kancab BULOG (bulog_branch_id) wajib diisi.', 400);
    if (!payload.complex_id) throw createError('Kompleks pergudangan (complex_id) wajib diisi.', 400);
    if (!payload.warehouse_unit_id) throw createError('Unit gudang (warehouse_unit_id) wajib diisi.', 400);
    if (!payload.counterparty_id) throw createError('Rekanan (counterparty_id) wajib diisi.', 400);
    if (!handedOverByName) throw createError('Nama pihak yang menyerahkan (handed_over_by_name) wajib diisi.', 400);
    if (!receivedByName) throw createError('Nama pihak yang menerima (received_by_name) wajib diisi.', 400);

    const processedBy = payload.processed_by || auditCtx.actorId;
    if (!processedBy) {
        throw createError('Petugas penyusun BAST (processed_by) wajib diisi.', 400);
    }

    const bastDate = parseDateOnly(payload.bast_date, 'tanggal BAST (bast_date)');
    const processedAt = parseDateTime(payload.processed_at, 'waktu proses (processed_at)', true) || new Date();

    const existingDoc = await BastDocument.findOne({ where: { bast_number: bastNumber } });
    if (existingDoc) {
        throw createError(`Nomor BAST "${bastNumber}" sudah digunakan.`, 400);
    }

    const createdId = await sequelize.transaction(async (transaction) => {
        await validateHeaderForeignKeys(
            {
                bulog_branch_id: payload.bulog_branch_id,
                complex_id: payload.complex_id,
                warehouse_unit_id: payload.warehouse_unit_id,
                counterparty_id: payload.counterparty_id,
                processed_by: processedBy,
                reference_type: referenceType,
                reference_id: payload.reference_id || null
            },
            transaction
        );

        const validatedItems = await normalizeAndValidateItems(payload.items, transaction);

        const bast = await BastDocument.create(
            {
                bast_number: bastNumber,
                bast_type: bastType,
                reference_type: referenceType,
                reference_id: referenceType === 'MANUAL' ? null : (payload.reference_id || null),
                bulog_branch_id: payload.bulog_branch_id,
                complex_id: payload.complex_id,
                warehouse_unit_id: payload.warehouse_unit_id,
                counterparty_id: payload.counterparty_id,
                handed_over_by_name: handedOverByName,
                received_by_name: receivedByName,
                bast_date: bastDate,
                notes: payload.notes !== undefined && payload.notes !== null && String(payload.notes).trim() !== ''
                    ? String(payload.notes).trim()
                    : null,
                processed_by: processedBy,
                processed_at: processedAt,
                approval_status: 'PENDING',
                status: 'DRAFT',
                created_by: auditCtx.actorId || processedBy
            },
            { transaction, auditCtx }
        );

        const itemRows = validatedItems.map((it) => ({
            ...it,
            bast_document_id: bast.id,
            created_by: auditCtx.actorId || processedBy
        }));

        await BastItem.bulkCreate(itemRows, {
            transaction,
            auditCtx,
            individualHooks: true
        });

        return bast.id;
    });

    return getBastDocumentByIdService(createdId);
};

const getAllBastDocumentsService = async (query = {}) => {
    const page = Math.max(parseInt(query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 100);
    const offset = (page - 1) * limit;

    const where = {};
    const andConditions = [];

    const keyword = query.search ? String(query.search).trim() : '';
    if (keyword) {
        andConditions.push({
            [Op.or]: [
                { bast_number: { [Op.like]: `%${keyword}%` } },
                { handed_over_by_name: { [Op.like]: `%${keyword}%` } },
                { received_by_name: { [Op.like]: `%${keyword}%` } },
                { notes: { [Op.like]: `%${keyword}%` } }
            ]
        });
    }

    if (query.bast_number) {
        where.bast_number = String(query.bast_number).trim().toUpperCase();
    }

    if (query.bast_type) {
        const types = String(query.bast_type)
            .split(',')
            .map((s) => s.trim().toUpperCase())
            .filter(Boolean);

        const invalid = types.filter((s) => !ALLOWED_BAST_TYPES.includes(s));
        if (invalid.length > 0) {
            throw createError(`Filter bast_type tidak valid: ${invalid.join(', ')}`, 400);
        }
        where.bast_type = types.length > 1 ? { [Op.in]: types } : types[0];
    }

    if (query.reference_type) {
        const refType = String(query.reference_type).trim().toUpperCase();
        if (!ALLOWED_REFERENCE_TYPES.includes(refType)) {
            throw createError(`Filter reference_type tidak valid: ${refType}`, 400);
        }
        where.reference_type = refType;
    }

    if (query.reference_id) {
        where.reference_id = query.reference_id;
    }

    if (query.status) {
        const statuses = String(query.status)
            .split(',')
            .map((s) => s.trim().toUpperCase())
            .filter(Boolean);

        const invalid = statuses.filter((s) => !ALLOWED_STATUSES.includes(s));
        if (invalid.length > 0) {
            throw createError(`Filter status tidak valid: ${invalid.join(', ')}`, 400);
        }
        where.status = statuses.length > 1 ? { [Op.in]: statuses } : statuses[0];
    }

    if (query.approval_status) {
        const appStatuses = String(query.approval_status)
            .split(',')
            .map((s) => s.trim().toUpperCase())
            .filter(Boolean);

        const invalidApp = appStatuses.filter((s) => !ALLOWED_APPROVAL_STATUSES.includes(s));
        if (invalidApp.length > 0) {
            throw createError(`Filter approval_status tidak valid: ${invalidApp.join(', ')}`, 400);
        }
        where.approval_status = appStatuses.length > 1 ? { [Op.in]: appStatuses } : appStatuses[0];
    }

    if (query.has_approved_doc !== undefined && query.has_approved_doc !== '') {
        const hasDoc = query.has_approved_doc === 'true' || query.has_approved_doc === '1';
        where.approved_doc_url = hasDoc
            ? { [Op.and]: [{ [Op.ne]: null }, { [Op.ne]: '' }] }
            : { [Op.or]: [{ [Op.is]: null }, { [Op.eq]: '' }] };
    }

    if (query.bulog_branch_id) where.bulog_branch_id = query.bulog_branch_id;
    if (query.complex_id) where.complex_id = query.complex_id;
    if (query.warehouse_unit_id) where.warehouse_unit_id = query.warehouse_unit_id;
    if (query.counterparty_id) where.counterparty_id = query.counterparty_id;
    if (query.processed_by) where.processed_by = query.processed_by;
    if (query.approved_by) where.approved_by = query.approved_by;

    if (query.bast_from || query.bast_to) {
        where.bast_date = {};
        if (query.bast_from) {
            where.bast_date[Op.gte] = parseDateOnly(query.bast_from, 'bast_from');
        }
        if (query.bast_to) {
            where.bast_date[Op.lte] = parseDateOnly(query.bast_to, 'bast_to');
        }
    }

    if (query.start_date || query.end_date) {
        where.created_at = {};
        if (query.start_date) {
            where.created_at[Op.gte] = new Date(`${query.start_date}T00:00:00.000+07:00`);
        }
        if (query.end_date) {
            where.created_at[Op.lte] = new Date(`${query.end_date}T23:59:59.999+07:00`);
        }
    }

    if (andConditions.length > 0) {
        where[Op.and] = andConditions;
    }

    const sortBy = ALLOWED_SORT_FIELDS.includes(query.sort_by) ? query.sort_by : 'created_at';
    const sortOrder = String(query.sort_order).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    const { count, rows } = await BastDocument.findAndCountAll({
        where,
        include: getBastIncludeOptions({
            stapelId: query.stapel_id || null,
            commodityId: query.commodity_id || null
        }),
        order: [[sortBy, sortOrder]],
        limit,
        offset,
        distinct: true
    });

    return {
        data: rows,
        totalData: count,
        totalPages: Math.ceil(count / limit),
        currentPage: page
    };
};

const getBastDocumentByIdService = async (id) => {
    const bast = await BastDocument.findByPk(id, {
        include: getBastIncludeOptions()
    });

    if (!bast) {
        throw createError('Dokumen BAST tidak ditemukan.', 404);
    }

    return bast;
};

const updateBastDocumentService = async (id, payload, auditCtx = {}) => {
    const existing = await BastDocument.findByPk(id);
    if (!existing) {
        throw createError('Dokumen BAST tidak ditemukan.', 404);
    }

    if (existing.status === 'ISSUED') {
        throw createError('Dokumen BAST yang sudah ISSUED tidak dapat diubah.', 400);
    }

    if (existing.status === 'CANCELLED') {
        throw createError('Dokumen BAST yang sudah CANCELLED tidak dapat diubah.', 400);
    }

    const nextBastNumber = payload.bast_number !== undefined
        ? String(payload.bast_number).trim().toUpperCase()
        : existing.bast_number;

    if (!nextBastNumber) {
        throw createError('Nomor BAST (bast_number) tidak boleh kosong.', 400);
    }

    if (nextBastNumber !== existing.bast_number) {
        const dup = await BastDocument.findOne({
            where: { bast_number: nextBastNumber, id: { [Op.ne]: id } }
        });
        if (dup) {
            throw createError(`Nomor BAST "${nextBastNumber}" sudah digunakan.`, 400);
        }
    }

    const nextBastType = payload.bast_type !== undefined
        ? String(payload.bast_type).trim().toUpperCase()
        : existing.bast_type;

    if (!ALLOWED_BAST_TYPES.includes(nextBastType)) {
        throw createError(`Jenis BAST "${nextBastType}" tidak valid.`, 400);
    }

    const nextReferenceType = payload.reference_type !== undefined
        ? String(payload.reference_type).trim().toUpperCase()
        : existing.reference_type;

    if (!ALLOWED_REFERENCE_TYPES.includes(nextReferenceType)) {
        throw createError(`Jenis referensi "${nextReferenceType}" tidak valid.`, 400);
    }

    const nextReferenceId = nextReferenceType === 'MANUAL'
        ? null
        : (payload.reference_id !== undefined ? payload.reference_id : existing.reference_id);

    const nextBranchId = payload.bulog_branch_id !== undefined ? payload.bulog_branch_id : existing.bulog_branch_id;
    const nextComplexId = payload.complex_id !== undefined ? payload.complex_id : existing.complex_id;
    const nextUnitId = payload.warehouse_unit_id !== undefined ? payload.warehouse_unit_id : existing.warehouse_unit_id;
    const nextCounterpartyId = payload.counterparty_id !== undefined ? payload.counterparty_id : existing.counterparty_id;
    const nextProcessedBy = payload.processed_by !== undefined ? payload.processed_by : existing.processed_by;

    const nextHandedOverBy = payload.handed_over_by_name !== undefined
        ? String(payload.handed_over_by_name).trim()
        : existing.handed_over_by_name;
    const nextReceivedBy = payload.received_by_name !== undefined
        ? String(payload.received_by_name).trim()
        : existing.received_by_name;
    const nextBastDate = payload.bast_date !== undefined
        ? parseDateOnly(payload.bast_date, 'tanggal BAST (bast_date)')
        : existing.bast_date;

    if (!nextHandedOverBy) throw createError('Nama pihak yang menyerahkan tidak boleh kosong.', 400);
    if (!nextReceivedBy) throw createError('Nama pihak yang menerima tidak boleh kosong.', 400);

    await sequelize.transaction(async (transaction) => {
        await validateHeaderForeignKeys(
            {
                bulog_branch_id: nextBranchId,
                complex_id: nextComplexId,
                warehouse_unit_id: nextUnitId,
                counterparty_id: nextCounterpartyId,
                processed_by: nextProcessedBy,
                reference_type: nextReferenceType,
                reference_id: nextReferenceId
            },
            transaction
        );

        await existing.update(
            {
                bast_number: nextBastNumber,
                bast_type: nextBastType,
                reference_type: nextReferenceType,
                reference_id: nextReferenceId,
                bulog_branch_id: nextBranchId,
                complex_id: nextComplexId,
                warehouse_unit_id: nextUnitId,
                counterparty_id: nextCounterpartyId,
                handed_over_by_name: nextHandedOverBy,
                received_by_name: nextReceivedBy,
                bast_date: nextBastDate,
                notes: payload.notes !== undefined
                    ? (payload.notes && String(payload.notes).trim() !== '' ? String(payload.notes).trim() : null)
                    : existing.notes,
                processed_by: nextProcessedBy,
                approval_status: existing.approval_status === 'REJECTED' ? 'PENDING' : existing.approval_status
            },
            { transaction, auditCtx }
        );

        if (Array.isArray(payload.items)) {
            const validatedItems = await normalizeAndValidateItems(payload.items, transaction);

            await BastItem.destroy({
                where: { bast_document_id: existing.id },
                transaction,
                auditCtx,
                individualHooks: true
            });

            await BastItem.bulkCreate(
                validatedItems.map((it) => ({
                    ...it,
                    bast_document_id: existing.id,
                    created_by: auditCtx.actorId || nextProcessedBy
                })),
                { transaction, auditCtx, individualHooks: true }
            );
        }
    });

    return getBastDocumentByIdService(id);
};

const approveBastDocumentService = async (id, payload = {}, file = null, auditCtx = {}) => {
    const approvalStatus = String(payload.approval_status || '').trim().toUpperCase();
    if (!['APPROVED', 'REJECTED'].includes(approvalStatus)) {
        throw createError('Status persetujuan (approval_status) harus APPROVED atau REJECTED.', 400);
    }

    const approverId = payload.approved_by || auditCtx.actorId;
    if (!approverId) {
        throw createError('User Kagud yang meng-ACC (approved_by) wajib diisi.', 400);
    }

    const approver = await User.findByPk(approverId);
    if (!approver) {
        throw createError('User Kagud (approved_by) tidak ditemukan.', 400);
    }

    const approvedAt = parseDateTime(payload.approved_at, 'waktu persetujuan (approved_at)', true) || new Date();
    const issueImmediately = payload.issue_immediately === true || payload.issue_immediately === 'true';
    const requireDocOnIssue = payload.require_doc === true || payload.require_doc === 'true';

    const docUrl = file ? toPublicDocUrl(file) : null;
    const docName = file ? file.originalname : null;
    const docUploadedAt = file ? new Date() : null;
    const docUploadedBy = file ? (auditCtx.actorId || approverId) : null;

    await sequelize.transaction(async (transaction) => {
        const bast = await BastDocument.findByPk(id, {
            transaction,
            lock: transaction.LOCK.UPDATE
        });

        if (!bast) {
            throw createError('Dokumen BAST tidak ditemukan.', 404);
        }

        if (bast.status === 'ISSUED') {
            throw createError('Dokumen BAST yang sudah ISSUED tidak dapat diubah status ACC-nya.', 400);
        }

        if (bast.status === 'CANCELLED') {
            throw createError('Dokumen BAST yang sudah CANCELLED tidak dapat di-ACC.', 400);
        }

        const updatePayload = {
            approval_status: approvalStatus,
            approved_by: approverId,
            approved_at: approvedAt,
            approval_notes: payload.approval_notes !== undefined && payload.approval_notes !== null && String(payload.approval_notes).trim() !== ''
                ? String(payload.approval_notes).trim()
                : bast.approval_notes
        };

        if (docUrl) {
            updatePayload.approved_doc_url = docUrl;
            updatePayload.approved_doc_name = docName;
            updatePayload.approved_doc_uploaded_at = docUploadedAt;
            updatePayload.approved_doc_uploaded_by = docUploadedBy;
        }

        if (approvalStatus === 'APPROVED' && issueImmediately) {
            const finalDocUrl = docUrl || bast.approved_doc_url;
            if (requireDocOnIssue && !finalDocUrl) {
                throw createError('Scan BAST bertanda tangan/stempel (approved_doc_url) wajib diunggah sebelum menerbitkan BAST.', 400);
            }
            updatePayload.status = 'ISSUED';
        }

        await bast.update(updatePayload, { transaction, auditCtx });
    });

    return getBastDocumentByIdService(id);
};

const uploadBastApprovedDocService = async (id, file, auditCtx = {}) => {
    if (!file) {
        throw createError('File scan BAST bertanda tangan (document_file) wajib diunggah.', 400);
    }

    const bast = await BastDocument.findByPk(id);
    if (!bast) {
        throw createError('Dokumen BAST tidak ditemukan.', 404);
    }

    const uploaderId = auditCtx.actorId || bast.approved_by || bast.processed_by || null;

    await bast.update(
        {
            approved_doc_url: toPublicDocUrl(file),
            approved_doc_name: file.originalname,
            approved_doc_uploaded_at: new Date(),
            approved_doc_uploaded_by: uploaderId
        },
        { auditCtx }
    );

    return getBastDocumentByIdService(id);
};

const issueBastDocumentService = async (id, payload = {}, auditCtx = {}) => {
    const requireDoc = payload.require_doc === true || payload.require_doc === 'true';

    await sequelize.transaction(async (transaction) => {
        const bast = await BastDocument.findByPk(id, {
            transaction,
            lock: transaction.LOCK.UPDATE
        });

        if (!bast) {
            throw createError('Dokumen BAST tidak ditemukan.', 404);
        }

        if (bast.status === 'ISSUED') {
            throw createError('Dokumen BAST ini sudah berstatus ISSUED.', 400);
        }

        if (bast.status === 'CANCELLED') {
            throw createError('Dokumen BAST yang sudah CANCELLED tidak dapat diterbitkan.', 400);
        }

        if (bast.approval_status !== 'APPROVED') {
            throw createError('Dokumen BAST belum di-ACC Kagud (approval_status harus APPROVED) sebelum diterbitkan.', 400);
        }

        if (requireDoc && !bast.approved_doc_url) {
            throw createError('Scan BAST bertanda tangan/stempel (approved_doc_url) wajib diunggah sebelum diterbitkan.', 400);
        }

        await bast.update(
            {
                status: 'ISSUED',
                approval_notes: payload.approval_notes || bast.approval_notes
            },
            { transaction, auditCtx }
        );
    });

    return getBastDocumentByIdService(id);
};

const cancelBastDocumentService = async (id, payload = {}, auditCtx = {}) => {
    const bast = await BastDocument.findByPk(id);
    if (!bast) {
        throw createError('Dokumen BAST tidak ditemukan.', 404);
    }

    if (bast.status === 'ISSUED') {
        throw createError('Dokumen BAST yang sudah ISSUED tidak dapat dibatalkan begitu saja.', 400);
    }

    await bast.update(
        {
            status: 'CANCELLED',
            approval_notes: payload.reason || payload.approval_notes || bast.approval_notes
        },
        { auditCtx }
    );

    return getBastDocumentByIdService(id);
};

const deleteBastDocumentService = async (id, auditCtx = {}) => {
    const bast = await BastDocument.findByPk(id);
    if (!bast) {
        throw createError('Dokumen BAST tidak ditemukan.', 404);
    }

    if (bast.status === 'ISSUED') {
        throw createError('Dokumen BAST yang sudah ISSUED tidak dapat dihapus.', 400);
    }

    await sequelize.transaction(async (transaction) => {
        await BastItem.destroy({
            where: { bast_document_id: bast.id },
            transaction,
            auditCtx,
            individualHooks: true
        });
        await bast.destroy({ transaction, auditCtx });
    });

    return {
        message: 'Dokumen BAST berhasil dihapus'
    };
};

module.exports = {
    createBastDocumentService,
    getAllBastDocumentsService,
    getBastDocumentByIdService,
    updateBastDocumentService,
    approveBastDocumentService,
    uploadBastApprovedDocService,
    issueBastDocumentService,
    cancelBastDocumentService,
    deleteBastDocumentService
};