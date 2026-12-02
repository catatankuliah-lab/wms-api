const { Op } = require('sequelize');
const { CctvCamera, WarehouseComplex, WarehouseUnit } = require('../models');

const ALLOWED_COVERAGE_TYPES = [
    'INDOOR_UNIT',
    'UNIT_PERIMETER',
    'GATE_ACCESS',
    'WEIGHBRIDGE',
    'COMPLEX_AREA'
];

const ALLOWED_STREAM_PROTOCOLS = [
    'RTSP',
    'HLS',
    'WEBRTC',
    'ONVIF',
    'SNAPSHOT_URL'
];

const ALLOWED_STATUSES = ['ONLINE', 'OFFLINE', 'MAINTENANCE'];

const ALLOWED_SORT_FIELDS = [
    'code',
    'name',
    'coverage_type',
    'stream_protocol',
    'nvr_channel',
    'status',
    'last_seen_at',
    'created_at',
    'updated_at'
];

const createError = (message, statusCode = 400) => {
    const err = new Error(message);
    err.statusCode = statusCode;
    return err;
};

const parseCoordinate = (value, min, max, fieldLabel) => {
    if (value === undefined || value === null || value === '') {
        return null;
    }
    const parsed = Number(value);
    if (Number.isNaN(parsed) || parsed < min || parsed > max) {
        throw createError(`Nilai ${fieldLabel} harus berupa angka valid antara ${min} sampai ${max}.`, 400);
    }
    return parsed;
};

const parseNullableDate = (value, fieldLabel) => {
    if (value === undefined || value === null || value === '') {
        return null;
    }
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
        throw createError(`Format ${fieldLabel} tidak valid.`, 400);
    }
    return parsed;
};

const validateLocations = async ({ complex_id, warehouse_unit_id }) => {
    if (!complex_id) {
        throw createError('Kompleks pergudangan induk (complex_id) wajib diisi.', 400);
    }

    const complex = await WarehouseComplex.findByPk(complex_id);
    if (!complex) {
        throw createError('Kompleks pergudangan induk (complex_id) tidak ditemukan.', 400);
    }

    if (warehouse_unit_id !== undefined && warehouse_unit_id !== null && warehouse_unit_id !== '') {
        const unit = await WarehouseUnit.findByPk(warehouse_unit_id);
        if (!unit) {
            throw createError('Unit gudang (warehouse_unit_id) tidak ditemukan.', 400);
        }
        if (unit.complex_id !== complex.id) {
            throw createError('Unit gudang (warehouse_unit_id) tidak termasuk dalam kompleks (complex_id) yang dipilih.', 400);
        }
        return unit.id;
    }

    return null;
};

const getCameraIncludeOptions = () => ([
    {
        model: WarehouseComplex,
        as: 'complex',
        attributes: ['id', 'code', 'name', 'status']
    },
    {
        model: WarehouseUnit,
        as: 'warehouseUnit',
        attributes: ['id', 'code', 'name', 'complex_id', 'status']
    }
]);

const createCctvCameraService = async (payload, auditCtx = {}) => {
    const code = String(payload.code || '').trim().toUpperCase();
    const name = String(payload.name || '').trim();
    const coverageType = String(payload.coverage_type || '').trim().toUpperCase();
    const streamProtocol = String(payload.stream_protocol || '').trim().toUpperCase();
    const status = payload.status !== undefined && String(payload.status).trim() !== ''
        ? String(payload.status).trim().toUpperCase()
        : 'ONLINE';

    if (!payload.complex_id) {
        throw createError('Kompleks pergudangan induk (complex_id) wajib diisi.', 400);
    }

    if (!code) {
        throw createError('Kode kamera CCTV (code) wajib diisi.', 400);
    }

    if (!name) {
        throw createError('Nama titik pantau kamera (name) wajib diisi.', 400);
    }

    if (!ALLOWED_COVERAGE_TYPES.includes(coverageType)) {
        throw createError(
            `Kategori area pantauan (coverage_type) "${coverageType}" tidak valid. Gunakan: ${ALLOWED_COVERAGE_TYPES.join(', ')}.`,
            400
        );
    }

    if (!ALLOWED_STREAM_PROTOCOLS.includes(streamProtocol)) {
        throw createError(
            `Protokol stream (stream_protocol) "${streamProtocol}" tidak valid. Gunakan: ${ALLOWED_STREAM_PROTOCOLS.join(', ')}.`,
            400
        );
    }

    if (!ALLOWED_STATUSES.includes(status)) {
        throw createError(`Status kamera "${status}" tidak valid. Gunakan: ${ALLOWED_STATUSES.join(', ')}.`, 400);
    }

    const existingCode = await CctvCamera.findOne({ where: { code } });
    if (existingCode) {
        throw createError(`Kode kamera CCTV "${code}" sudah digunakan.`, 400);
    }

    const validUnitId = await validateLocations({
        complex_id: payload.complex_id,
        warehouse_unit_id: payload.warehouse_unit_id
    });

    const latitude = parseCoordinate(payload.latitude, -90, 90, 'latitude');
    const longitude = parseCoordinate(payload.longitude, -180, 180, 'longitude');
    const lastSeenAt = parseNullableDate(payload.last_seen_at, 'last_seen_at');

    const created = await CctvCamera.create(
        {
            complex_id: payload.complex_id,
            warehouse_unit_id: validUnitId,
            code,
            name,
            zone_label: payload.zone_label !== undefined && payload.zone_label !== null && String(payload.zone_label).trim() !== ''
                ? String(payload.zone_label).trim()
                : null,
            coverage_type: coverageType,
            stream_protocol: streamProtocol,
            stream_url: payload.stream_url !== undefined && payload.stream_url !== null && String(payload.stream_url).trim() !== ''
                ? String(payload.stream_url).trim()
                : null,
            snapshot_url: payload.snapshot_url !== undefined && payload.snapshot_url !== null && String(payload.snapshot_url).trim() !== ''
                ? String(payload.snapshot_url).trim()
                : null,
            nvr_channel: payload.nvr_channel !== undefined && payload.nvr_channel !== null && String(payload.nvr_channel).trim() !== ''
                ? String(payload.nvr_channel).trim().toUpperCase()
                : null,
            latitude,
            longitude,
            status,
            last_seen_at: lastSeenAt
        },
        { auditCtx }
    );

    return getCctvCameraByIdService(created.id);
};

const getAllCctvCamerasService = async (query = {}) => {
    const page = Math.max(parseInt(query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 100);
    const offset = (page - 1) * limit;

    const where = {};
    const andConditions = [];

    // 1. Pencarian bebas (code, name, zone_label, nvr_channel)
    const keyword = query.search ? String(query.search).trim() : '';
    if (keyword) {
        andConditions.push({
            [Op.or]: [
                { code: { [Op.like]: `%${keyword}%` } },
                { name: { [Op.like]: `%${keyword}%` } },
                { zone_label: { [Op.like]: `%${keyword}%` } },
                { nvr_channel: { [Op.like]: `%${keyword}%` } }
            ]
        });
    }

    // 2. Filter kode kamera spesifik
    if (query.code) {
        where.code = String(query.code).trim().toUpperCase();
    }

    // 3. Filter kompleks & unit gudang / scope area
    if (query.complex_id) {
        where.complex_id = query.complex_id;
    }

    if (query.warehouse_unit_id) {
        where.warehouse_unit_id = query.warehouse_unit_id;
    } else if (query.scope) {
        const scopeVal = String(query.scope).trim().toLowerCase();
        if (scopeVal === 'unit') {
            where.warehouse_unit_id = { [Op.ne]: null };
        } else if (scopeVal === 'complex_area') {
            where.warehouse_unit_id = { [Op.is]: null };
        } else {
            throw createError('Filter scope tidak valid. Gunakan: unit atau complex_area.', 400);
        }
    }

    // 4. Filter kategori area pantauan (1 atau multi nilai dipisah koma)
    if (query.coverage_type) {
        const types = String(query.coverage_type)
            .split(',')
            .map((t) => t.trim().toUpperCase())
            .filter(Boolean);

        const invalidTypes = types.filter((t) => !ALLOWED_COVERAGE_TYPES.includes(t));
        if (invalidTypes.length > 0) {
            throw createError(`Filter coverage_type tidak valid: ${invalidTypes.join(', ')}`, 400);
        }

        where.coverage_type = types.length > 1 ? { [Op.in]: types } : types[0];
    }

    // 5. Filter protokol stream (1 atau multi nilai dipisah koma)
    if (query.stream_protocol) {
        const protocols = String(query.stream_protocol)
            .split(',')
            .map((p) => p.trim().toUpperCase())
            .filter(Boolean);

        const invalidProtocols = protocols.filter((p) => !ALLOWED_STREAM_PROTOCOLS.includes(p));
        if (invalidProtocols.length > 0) {
            throw createError(`Filter stream_protocol tidak valid: ${invalidProtocols.join(', ')}`, 400);
        }

        where.stream_protocol = protocols.length > 1 ? { [Op.in]: protocols } : protocols[0];
    }

    // 6. Filter status konektivitas (1 atau multi nilai dipisah koma)
    if (query.status) {
        const statuses = String(query.status)
            .split(',')
            .map((s) => s.trim().toUpperCase())
            .filter(Boolean);

        const invalidStatuses = statuses.filter((s) => !ALLOWED_STATUSES.includes(s));
        if (invalidStatuses.length > 0) {
            throw createError(`Filter status tidak valid: ${invalidStatuses.join(', ')}`, 400);
        }

        where.status = statuses.length > 1 ? { [Op.in]: statuses } : statuses[0];
    }

    // 7. Filter NVR channel
    if (query.nvr_channel) {
        where.nvr_channel = String(query.nvr_channel).trim().toUpperCase();
    }

    // 8. Filter ketersediaan koordinat
    if (query.has_coords !== undefined && query.has_coords !== '') {
        const hasCoords = query.has_coords === 'true' || query.has_coords === '1';
        if (hasCoords) {
            andConditions.push({
                latitude: { [Op.ne]: null },
                longitude: { [Op.ne]: null }
            });
        } else {
            andConditions.push({
                [Op.or]: [
                    { latitude: { [Op.is]: null } },
                    { longitude: { [Op.is]: null } }
                ]
            });
        }
    }

    // 9. Filter last_seen_at
    if (query.online_since || query.offline_since) {
        where.last_seen_at = {};
        if (query.online_since) {
            where.last_seen_at[Op.gte] = parseNullableDate(query.online_since, 'online_since');
        }
        if (query.offline_since) {
            where.last_seen_at[Op.lte] = parseNullableDate(query.offline_since, 'offline_since');
        }
    }

    // 10. Filter rentang tanggal pembuatan (created_at)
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

    const { count, rows } = await CctvCamera.findAndCountAll({
        where,
        include: getCameraIncludeOptions(),
        order: [[sortBy, sortOrder]],
        limit,
        offset
    });

    return {
        data: rows,
        totalData: count,
        totalPages: Math.ceil(count / limit),
        currentPage: page
    };
};

const getCctvCameraByIdService = async (id) => {
    const camera = await CctvCamera.findByPk(id, {
        include: getCameraIncludeOptions()
    });

    if (!camera) {
        throw createError('Data kamera CCTV tidak ditemukan.', 404);
    }

    return camera;
};

const updateCctvCameraService = async (id, payload, auditCtx = {}) => {
    const camera = await CctvCamera.findByPk(id);
    if (!camera) {
        throw createError('Data kamera CCTV tidak ditemukan.', 404);
    }

    const nextCode = payload.code !== undefined
        ? String(payload.code).trim().toUpperCase()
        : camera.code;

    const nextName = payload.name !== undefined
        ? String(payload.name).trim()
        : camera.name;

    const nextCoverageType = payload.coverage_type !== undefined
        ? String(payload.coverage_type).trim().toUpperCase()
        : camera.coverage_type;

    const nextStreamProtocol = payload.stream_protocol !== undefined
        ? String(payload.stream_protocol).trim().toUpperCase()
        : camera.stream_protocol;

    const nextStatus = payload.status !== undefined
        ? String(payload.status).trim().toUpperCase()
        : camera.status;

    if (!nextCode) {
        throw createError('Kode kamera CCTV (code) tidak boleh kosong.', 400);
    }

    if (!nextName) {
        throw createError('Nama titik pantau kamera (name) tidak boleh kosong.', 400);
    }

    if (!ALLOWED_COVERAGE_TYPES.includes(nextCoverageType)) {
        throw createError(
            `Kategori area pantauan (coverage_type) "${nextCoverageType}" tidak valid. Gunakan: ${ALLOWED_COVERAGE_TYPES.join(', ')}.`,
            400
        );
    }

    if (!ALLOWED_STREAM_PROTOCOLS.includes(nextStreamProtocol)) {
        throw createError(
            `Protokol stream (stream_protocol) "${nextStreamProtocol}" tidak valid. Gunakan: ${ALLOWED_STREAM_PROTOCOLS.join(', ')}.`,
            400
        );
    }

    if (!ALLOWED_STATUSES.includes(nextStatus)) {
        throw createError(`Status kamera "${nextStatus}" tidak valid. Gunakan: ${ALLOWED_STATUSES.join(', ')}.`, 400);
    }

    if (nextCode !== camera.code) {
        const dupCode = await CctvCamera.findOne({
            where: { code: nextCode, id: { [Op.ne]: id } }
        });
        if (dupCode) {
            throw createError(`Kode kamera CCTV "${nextCode}" sudah digunakan.`, 400);
        }
    }

    const nextComplexId = payload.complex_id !== undefined ? payload.complex_id : camera.complex_id;
    const nextUnitIdInput = payload.warehouse_unit_id !== undefined
        ? payload.warehouse_unit_id
        : camera.warehouse_unit_id;

    const validUnitId = await validateLocations({
        complex_id: nextComplexId,
        warehouse_unit_id: nextUnitIdInput
    });

    const nextLatitude = payload.latitude !== undefined
        ? parseCoordinate(payload.latitude, -90, 90, 'latitude')
        : camera.latitude;

    const nextLongitude = payload.longitude !== undefined
        ? parseCoordinate(payload.longitude, -180, 180, 'longitude')
        : camera.longitude;

    const nextLastSeenAt = payload.last_seen_at !== undefined
        ? parseNullableDate(payload.last_seen_at, 'last_seen_at')
        : camera.last_seen_at;

    await camera.update(
        {
            complex_id: nextComplexId,
            warehouse_unit_id: validUnitId,
            code: nextCode,
            name: nextName,
            zone_label: payload.zone_label !== undefined
                ? (payload.zone_label && String(payload.zone_label).trim() !== '' ? String(payload.zone_label).trim() : null)
                : camera.zone_label,
            coverage_type: nextCoverageType,
            stream_protocol: nextStreamProtocol,
            stream_url: payload.stream_url !== undefined
                ? (payload.stream_url && String(payload.stream_url).trim() !== '' ? String(payload.stream_url).trim() : null)
                : camera.stream_url,
            snapshot_url: payload.snapshot_url !== undefined
                ? (payload.snapshot_url && String(payload.snapshot_url).trim() !== '' ? String(payload.snapshot_url).trim() : null)
                : camera.snapshot_url,
            nvr_channel: payload.nvr_channel !== undefined
                ? (payload.nvr_channel && String(payload.nvr_channel).trim() !== '' ? String(payload.nvr_channel).trim().toUpperCase() : null)
                : camera.nvr_channel,
            latitude: nextLatitude,
            longitude: nextLongitude,
            status: nextStatus,
            last_seen_at: nextLastSeenAt
        },
        { auditCtx }
    );

    return getCctvCameraByIdService(id);
};

const deleteCctvCameraService = async (id, auditCtx = {}) => {
    const camera = await CctvCamera.findByPk(id);
    if (!camera) {
        throw createError('Data kamera CCTV tidak ditemukan.', 404);
    }

    await camera.destroy({ auditCtx });

    return {
        message: 'Data kamera CCTV berhasil dihapus'
    };
};

module.exports = {
    createCctvCameraService,
    getAllCctvCamerasService,
    getCctvCameraByIdService,
    updateCctvCameraService,
    deleteCctvCameraService
};