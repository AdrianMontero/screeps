var energyUtil = require('util.energy');

var roleRepairer = {

    /** @param {Creep} creep **/
    run: function(creep){
        if(creep.memory.repairing && creep.store[RESOURCE_ENERGY] === 0){
            creep.memory.repairing = false;
            creep.say('🔄');
        }
        if(!creep.memory.repairing && creep.store.getFreeCapacity() === 0){
            creep.memory.repairing = true;
            creep.say('🔧');
        }

        if(creep.memory.repairing){
            // Estructura dañada mas cercana. Murallas y ramparts solo si estan muy
            // bajas (tienen millones de hits y vaciarian al reparador).
            var target = creep.pos.findClosestByPath(FIND_STRUCTURES, {
                filter: s => s.hits < s.hitsMax && (
                    (s.structureType !== STRUCTURE_WALL && s.structureType !== STRUCTURE_RAMPART) ||
                    s.hits < 10000
                )
            });
            if(target){
                if(creep.repair(target) === ERR_NOT_IN_RANGE){
                    creep.moveTo(target, {visualizePathStyle: {stroke: '#ff9999'}});
                }
            } else {
                // Nada que reparar: construir o subir el controlador
                var site = creep.pos.findClosestByPath(FIND_CONSTRUCTION_SITES);
                if(site){
                    if(creep.build(site) === ERR_NOT_IN_RANGE){
                        creep.moveTo(site, {visualizePathStyle: {stroke: '#33ff33'}});
                    }
                } else if(creep.upgradeController(creep.room.controller) === ERR_NOT_IN_RANGE){
                    creep.moveTo(creep.room.controller, {visualizePathStyle: {stroke: '#66ccff'}});
                }
            }
        } else {
            energyUtil.gather(creep);
        }
    }
};

module.exports = roleRepairer;
