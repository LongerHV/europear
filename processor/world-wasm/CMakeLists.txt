cmake_minimum_required(VERSION 3.16)
project(world_wasm)

set(WORLD_SRC
    World/src/harvest.cpp
    World/src/cheaptrick.cpp
    World/src/d4c.cpp
    World/src/stonemask.cpp
    World/src/matlabfunctions.cpp
    World/src/common.cpp
    World/src/fft.cpp
    world_bridge.cpp
)

add_executable(world_wasm ${WORLD_SRC})

target_include_directories(world_wasm PRIVATE ${CMAKE_CURRENT_SOURCE_DIR}/World/src)

set_target_properties(world_wasm PROPERTIES
    LINK_FLAGS "\
        -s WASM=1 \
        -s EXPORTED_FUNCTIONS=['_malloc','_free','_teto_analyse','_teto_get_frame_count'] \
        -s EXPORTED_RUNTIME_METHODS=['cwrap','getValue','setValue','HEAPF64','HEAP16'] \
        -s ALLOW_MEMORY_GROWTH=1 \
        -s INITIAL_MEMORY=67108864 \
        -s MODULARIZE=1 \
        -s EXPORT_NAME='WorldModule' \
        -O3"
)
