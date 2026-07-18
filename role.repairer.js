var energyUtil = require('util.energy');
var repair = require('util.repair');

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
            // Prioriza criticas por ratio de vida y mantiene ramparts/muros al umbral
            var target = repair.pick(creep.room, creep.pos, true);
            if(target){
                if(creep.repair(target) === ERR_NOT_IN_RANGE){
                    creep.travelTo(target, {visualizePathStyle: {stroke: '#ff9999'}});
                }
            } else {
                // Nada que reparar: construir o subir el controlador
                var site = creep.pos.findClosestByPath(FIND_CONSTRUCTION_SITES);
                if(site){
                    if(creep.build(site) === ERR_NOT_IN_RANGE){
                        creep.travelTo(site, {visualizePathStyle: {stroke: '#33ff33'}});
                    }
                } else if(creep.upgradeController(creep.room.controller) === ERR_NOT_IN_RANGE){
                    creep.travelTo(creep.room.controller, {visualizePathStyle: {stroke: '#66ccff'}});
                }
            }
        } else {
            energyUtil.gather(creep);
        }
    }
};

module.exports = roleRepairer;
