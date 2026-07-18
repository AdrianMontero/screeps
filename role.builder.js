var energyUtil = require('util.energy');

var roleBuilder = {

    /** @param {Creep} creep **/
    run: function(creep){
        if(creep.memory.building && creep.store[RESOURCE_ENERGY] === 0){
            creep.memory.building = false;
            creep.say('🔄');
        }
        if(!creep.memory.building && creep.store.getFreeCapacity() === 0){
            creep.memory.building = true;
            creep.say('🚧');
        }

        if(creep.memory.building){
            var site = creep.pos.findClosestByPath(FIND_CONSTRUCTION_SITES);
            if(site){
                if(creep.build(site) === ERR_NOT_IN_RANGE){
                    creep.travelTo(site, {visualizePathStyle: {stroke: '#33ff33'}});
                }
            } else {
                // Sin obras pendientes: ayudar subiendo el controlador
                if(creep.upgradeController(creep.room.controller) === ERR_NOT_IN_RANGE){
                    creep.travelTo(creep.room.controller, {visualizePathStyle: {stroke: '#66ccff'}});
                }
            }
        } else {
            energyUtil.gather(creep);
        }
    }
};

module.exports = roleBuilder;
