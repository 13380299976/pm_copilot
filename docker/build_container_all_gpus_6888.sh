#!/bin/bash


docker run --rm --gpus all -itd -p 6888:6888 --name zjj_container_6888 --ipc=host \
	-v /home/zjj:/workspace/zjj \
	-v /store/zjj:/store/zjj \
	opencall:0.22_pm_copilot /bin/bash

