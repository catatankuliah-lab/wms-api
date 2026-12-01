const { encodeId, decodeId } = require('../utils/hashid');
const {
    createEmployeeService,
    getAllEmployeesService,
    getEmployeeByIdService,
    updateEmployeeService,
    deleteEmployeeService
} = require('../services/employee');

const createEmployee = async (req, res) => {
    try {
        const body = { ...req.body };

        if (body.company_id) body.company_id = decodeId(body.company_id);
        if (body.branch_id) body.branch_id = decodeId(body.branch_id);
        if (body.department_id) body.department_id = decodeId(body.department_id);
        if (body.job_position_id) body.job_position_id = decodeId(body.job_position_id);

        const result = await createEmployeeService(body);

        const formattedResult = {
            ...result,
            id: encodeId(result.id),
            company_id: encodeId(result.company_id),
            branch_id: encodeId(result.branch_id),
            department_id: encodeId(result.department_id),
            job_position_id: encodeId(result.job_position_id)
        };

        return res.status(201).json({ 
            status: 'success', 
            message: 'Karyawan berhasil ditambahkan', 
            data: formattedResult 
        });
    } catch (error) {
        return res.status(400).json({ 
            status: 'error', 
            message: error.message 
        });
    }
};

const getEmployees = async (req, res) => {
    try {
        const query = { ...req.query };

        // Mapping parameter filter dari frontend ke backend serta proses decode HashID
        if (query.department) {
            query.department_id = decodeId(query.department);
            delete query.department;
        }
        if (query.position) {
            query.job_position_id = decodeId(query.position);
            delete query.position;
        }

        if (query.company_id) query.company_id = decodeId(query.company_id);
        if (query.branch_id) query.branch_id = decodeId(query.branch_id);
        if (query.department_id && typeof query.department_id === 'string') query.department_id = decodeId(query.department_id);
        if (query.job_position_id && typeof query.job_position_id === 'string') query.job_position_id = decodeId(query.job_position_id);

        const result = await getAllEmployeesService(query);

        const formattedData = result.data.map(emp => {
            const empJson = emp.toJSON ? emp.toJSON() : emp;
            return {
                ...empJson,
                id: encodeId(empJson.id),
                company_id: encodeId(empJson.company_id),
                branch_id: encodeId(empJson.branch_id),
                department_id: encodeId(empJson.department_id),
                job_position_id: encodeId(empJson.job_position_id)
            };
        });

        return res.status(200).json({ 
            status: 'success', 
            message: 'Berhasil mengambil data karyawan', 
            totalData: result.totalData,
            totalPages: result.totalPages,
            currentPage: result.currentPage,
            data: formattedData 
        });
    } catch (error) {
        return res.status(500).json({ 
            status: 'error', 
            message: error.message 
        });
    }
};

const getEmployeeById = async (req, res) => {
    try {
        const realId = decodeId(req.params.id);
        if (!realId) {
            return res.status(400).json({ status: 'error', message: 'ID tidak valid.' });
        }

        const result = await getEmployeeByIdService(realId);
        const empJson = result.toJSON ? result.toJSON() : result;

        const formattedResult = {
            ...empJson,
            id: encodeId(empJson.id),
            company_id: encodeId(empJson.company_id),
            branch_id: encodeId(empJson.branch_id),
            department_id: encodeId(empJson.department_id),
            job_position_id: encodeId(empJson.job_position_id)
        };

        return res.status(200).json({ 
            status: 'success', 
            message: 'Detail karyawan ditemukan', 
            data: formattedResult 
        });
    } catch (error) {
        return res.status(404).json({ 
            status: 'error', 
            message: error.message 
        });
    }
};

const updateEmployee = async (req, res) => {
    try {
        const realId = decodeId(req.params.id);
        if (!realId) {
            return res.status(400).json({ status: 'error', message: 'ID tidak valid.' });
        }

        const body = { ...req.body };
        if (body.company_id) body.company_id = decodeId(body.company_id);
        if (body.branch_id) body.branch_id = decodeId(body.branch_id);
        if (body.department_id) body.department_id = decodeId(body.department_id);
        if (body.job_position_id) body.job_position_id = decodeId(body.job_position_id);

        const result = await updateEmployeeService(realId, body);
        const empJson = result.toJSON ? result.toJSON() : result;

        const formattedResult = {
            ...empJson,
            id: encodeId(empJson.id),
            company_id: encodeId(empJson.company_id),
            branch_id: encodeId(empJson.branch_id),
            department_id: encodeId(empJson.department_id),
            job_position_id: encodeId(empJson.job_position_id)
        };

        return res.status(200).json({ 
            status: 'success', 
            message: 'Data karyawan berhasil diupdate', 
            data: formattedResult 
        });
    } catch (error) {
        return res.status(400).json({ 
            status: 'error', 
            message: error.message 
        });
    }
};

const deleteEmployee = async (req, res) => {
    try {
        const realId = decodeId(req.params.id);
        if (!realId) {
            return res.status(400).json({ status: 'error', message: 'ID tidak valid.' });
        }

        const result = await deleteEmployeeService(realId);
        return res.status(200).json({ 
            status: 'success', 
            ...result 
        });
    } catch (error) {
        return res.status(404).json({ 
            status: 'error', 
            message: error.message 
        });
    }
};

module.exports = {
    createEmployee,
    getEmployees,
    getEmployeeById,
    updateEmployee,
    deleteEmployee
};