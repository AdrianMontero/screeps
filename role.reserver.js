// Reservador (punto 6): viaja a la sala remota y reserva su controlador para
// duplicar la produccion de sus fuentes. Si la sala es de otro jugador o esta
// reservada por un rival, ataca la reserva.

var remote = require('manager.remote');

var roleReserver = {

    /** @param {Creep} creep **/
    run: function(creep){
        var target = creep.memory.targetRoom;
        if(creep.room.name !== target){ remote.travel(creep, target); return; }
        if(!remote.assess(creep)){ remote.goHome(creep); return; }

        var ctrl = creep.room.controller;
        if(!ctrl){ return; }

        var mine = creep.owner.username;
        var enemyReservation = ctrl.reservation && ctrl.reservation.username !== mine;
        var enemyOwner = ctrl.owner && !ctrl.my;

        if(enemyOwner || enemyReservation){
            if(creep.attackController(ctrl) === ERR_NOT_IN_RANGE){
                creep.travelTo(ctrl, {reusePath: 20});
            }
            return;
        }

        if(creep.reserveController(ctrl) === ERR_NOT_IN_RANGE){
            creep.travelTo(ctrl, {reusePath: 20, visualizePathStyle: {stroke: '#66ccff'}});
        }
    }
};

module.exports = roleReserver;
