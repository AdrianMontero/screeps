// Gestion de defensa (punto 7): detecta amenazas, decide cuantos defensores
// hacen falta y activa el modo seguro (safe mode) si el nucleo esta en peligro.

var Cache = require('util.cache');

var defenseManager = {

    // Creeps hostiles con partes peligrosas (memoizado por tick)
    threats: function(room){
        return Cache.once('threats_' + room.name, function(){
            return room.find(FIND_HOSTILE_CREEPS, {
                filter: c => c.getActiveBodyparts(ATTACK) > 0 ||
                             c.getActiveBodyparts(RANGED_ATTACK) > 0 ||
                             c.getActiveBodyparts(WORK) > 0 ||
                             c.getActiveBodyparts(HEAL) > 0
            });
        });
    },

    // Nº de defensores deseado en la sala
    desiredDefenders: function(room){
        var n = this.threats(room).length;
        return n ? Math.min(n + 1, 4) : 0;
    },

    // Modo seguro automatico: si hay amenaza y una estructura nucleo esta sufriendo
    run: function(room){
        var ctrl = room.controller;
        if(!ctrl || !ctrl.my){ return; }
        if(ctrl.safeMode || ctrl.safeModeAvailable === 0 || ctrl.safeModeCooldown){ return; }
        if(!this.threats(room).length){ return; }

        var coreHurt = room.find(FIND_MY_STRUCTURES, {
            filter: s => (s.structureType === STRUCTURE_SPAWN ||
                          s.structureType === STRUCTURE_STORAGE) && s.hits < s.hitsMax
        }).length > 0;

        if(coreHurt && ctrl.activateSafeMode() === OK){
            console.log('[' + room.name + '] ⚠️ SAFE MODE activado');
        }
    }
};

module.exports = defenseManager;
