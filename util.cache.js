// Cache por tick (punto 4): memoiza calculos costosos (conteos de creeps,
// room.find, clasificacion de estructuras) para no repetirlos muchas veces por
// tick. El almacen se descarta automaticamente cuando cambia Game.time.

var _bucket = { time: -1 };

function bucket(){
    if(_bucket.time !== Game.time){ _bucket = { time: Game.time }; }
    return _bucket;
}

var Cache = {

    // Memoiza fn() bajo 'key' durante el tick actual
    once: function(key, fn){
        var b = bucket();
        if(!(key in b)){ b[key] = fn(); }
        return b[key];
    },

    // Mapa "home|role" -> nº de creeps, calculado una sola vez por tick.
    // Se cuenta por la sala de origen (memory.home) para que los creeps
    // remotos sigan contando en la poblacion de su base.
    counts: function(){
        return Cache.once('counts', function(){
            var m = {};
            for(var name in Game.creeps){
                var c = Game.creeps[name];
                var home = c.memory.home || c.room.name;
                var key = home + '|' + (c.memory.role || 'none');
                m[key] = (m[key] || 0) + 1;
            }
            return m;
        });
    },

    // Nº de creeps de un rol pertenecientes a una sala
    count: function(roomName, role){
        return Cache.counts()[roomName + '|' + role] || 0;
    }
};

module.exports = Cache;
