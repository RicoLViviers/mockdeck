const crypto = require("node:crypto");

function isRecord(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

class DataStore {
    constructor(resources) {
        this.resources = new Map();

        for (const [name, records] of Object.entries(resources)) {
            if (!/^[A-Za-z0-9_-]+$/.test(name) || !Array.isArray(records)) {
                throw new Error(`Invalid resource "${name}": expected an array of records.`);
            }

            const ids = new Set();
            const copiedRecords = records.map((record) => {
                if (!isRecord(record)) {
                    throw new Error(`Invalid record in "${name}": expected a JSON object.`);
                }
                if (record.id === undefined || !["string", "number"].includes(typeof record.id)) {
                    throw new Error(`Invalid record in "${name}": each record must have a string or number id.`);
                }

                const key = String(record.id);
                if (ids.has(key)) {
                    throw new Error(`Invalid resource "${name}": duplicate id "${key}".`);
                }
                ids.add(key);
                return { ...record };
            });

            this.resources.set(name, copiedRecords);
        }
    }

    hasResource(name) {
        return this.resources.has(name);
    }

    list(name, filters) {
        const records = this.resources.get(name);
        return records.filter((record) => filters.every(([key, value]) => (
            Object.prototype.hasOwnProperty.call(record, key) && String(record[key]) === value
        )));
    }

    get(name, id) {
        return this.resources.get(name).find((record) => String(record.id) === id);
    }

    create(name, record) {
        const records = this.resources.get(name);
        const created = { ...record };
        if (created.id === undefined) {
            const numericIds = records
                .map((item) => item.id)
                .filter((id) => typeof id === "number" && Number.isSafeInteger(id));
            const maxNumericId = numericIds.reduce((max, id) => Math.max(max, id), Number.NEGATIVE_INFINITY);
            const nextNumericId = numericIds.length === 0 ? 1 : maxNumericId + 1;
            created.id = numericIds.length === records.length && Number.isSafeInteger(nextNumericId)
                ? nextNumericId
                : crypto.randomUUID();
        }

        if (records.some((item) => String(item.id) === String(created.id))) {
            return null;
        }
        records.push(created);
        return created;
    }

    replace(name, id, record) {
        const records = this.resources.get(name);
        const index = records.findIndex((item) => String(item.id) === id);
        if (index === -1) return undefined;

        records[index] = { ...record, id: records[index].id };
        return records[index];
    }

    update(name, id, patch) {
        const records = this.resources.get(name);
        const index = records.findIndex((item) => String(item.id) === id);
        if (index === -1) return undefined;

        records[index] = { ...records[index], ...patch, id: records[index].id };
        return records[index];
    }

    remove(name, id) {
        const records = this.resources.get(name);
        const index = records.findIndex((item) => String(item.id) === id);
        if (index === -1) return false;
        records.splice(index, 1);
        return true;
    }
}

module.exports = { DataStore, isRecord };
