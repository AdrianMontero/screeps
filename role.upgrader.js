// Upgrader estatico (punto 1): bebe del contenedor/link pegado al controlador
// (lo llenan los porteadores / la red de links) y se queda alli subiendo el
// controlador, sin ir a competir por las fuentes. Si aun no hay contenedor de
// controlador, usa la recogida generica como respaldo.

var energyUtil = require('util.energy');
var S = require('util.structures');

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
                creep.travelTo(creep.room.controller, {visualizePathStyle: {stroke: '#66ccff'}, reusePath: 20});
            }
        } else {
            // Coger del contenedor/link del controlador si tiene energia
            var supply = S.controllerSupply(creep.room);
            if(supply && supply.store[RESOURCE_ENERGY] > 0){
                if(creep.withdraw(supply, RESOURCE_ENERGY) === ERR_NOT_IN_RANGE){
                    creep.travelTo(supply, {visualizePathStyle: {stroke: '#ffaa00'}, reusePath: 20});
                }
            } else {
                // Respaldo (todavia sin infraestructura de controlador)
                energyUtil.gather(creep);
            }
        }
    }
};

module.exports = roleUpgrader;
