var energyUtil = require('util.energy');

var roleUpgrader = {

    /** @param {Creep} creep **/
    run: function(creep){
        if(creep.memory.upgrading && creep.store[RESOURCE_ENERGY] === 0){
            creep.memory.upgrading = false;
            creep.say('🔄');
        }
        if(!creep.memory.upgrading && creep.store.getFreeCapacity() === 0){
            creep.memory.upgrading = true;
            creep.say('⚡');
        }

        if(creep.memory.upgrading){
            if(creep.upgradeController(creep.room.controller) === ERR_NOT_IN_RANGE){
                creep.moveTo(creep.room.controller, {visualizePathStyle: {stroke: '#66ccff'}});
            }
        } else {
            // Coge energia almacenada antes que minar (no compite con los mineros)
            energyUtil.gather(creep);
        }
    }
};

module.exports = roleUpgrader;
