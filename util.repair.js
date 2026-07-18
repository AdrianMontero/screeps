// Seleccion de objetivo de reparacion (punto 11).
// Prioridad: 1) estructuras criticas (no muralla/rampart) por debajo del 90% de
// vida, la mas urgente primero; 2) opcionalmente ramparts/murallas por debajo de
// un umbral objetivo (para no vaciar la energia en estructuras de millones de hits).

var DEFENSE_TARGET = 100000;   // vida objetivo para ramparts/murallas

var repairUtil = {

    defenseTarget: DEFENSE_TARGET,

    // Mejor estructura a reparar desde 'pos'. includeDefenses = mantener ramparts/muros.
    pick: function(room, pos, includeDefenses){
        var critical = room.find(FIND_STRUCTURES, {
            filter: s => s.structureType !== STRUCTURE_WALL &&
                         s.structureType !== STRUCTURE_RAMPART &&
                         s.hits < s.hitsMax * 0.9
        });
        if(critical.length){
            return critical.reduce((a, b) =>
                (a.hits / a.hitsMax <= b.hits / b.hitsMax) ? a : b);   // la de menor ratio
        }

        if(includeDefenses){
            var defenses = room.find(FIND_STRUCTURES, {
                filter: s => (s.structureType === STRUCTURE_RAMPART ||
                              s.structureType === STRUCTURE_WALL) &&
                             s.hits < DEFENSE_TARGET
            });
            if(defenses.length){
                return pos.findClosestByRange(defenses);
            }
        }
        return null;
    }
};

module.exports = repairUtil;
