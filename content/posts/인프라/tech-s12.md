---
title: "컨테이너는 떴는데 서버가 아직 요청을 못 받을 때"
date: 2025-10-16
draft: false
slug: "tech-s12"
categories:
  - "인프라"
subcategories:
  - "Docker"
tags:
  - "workflow"
summary: "컨테이너 이미지를 다 만들어도 패키지 설치, 폴더 연결, GPU 인식, 가상환경 활성화까지 맞아야 서비스가 정상 동작한다. AI-Container-Suite와 ComfyUI 래퍼 설정을 비교하며 빌드부터 포트까지 미응답 원인을 찾는 6단계를 따라간다."
cover: ""
canonical: ""
comments: false
notion_id: "3dcdcd44-779f-814a-8730-df8322257e29"
generated_by: "notion"
math: true
---
설치할 파일은 미리 담아 둘 수 있지만, 서버가 요청을 받으려면 실행할 때 갖춰야 할 조건이 남는다. 도커는 프로그램과 실행 환경을 **이미지**(image)라는 틀로 묶고, 그 위에 격리된 공간인 **컨테이너**(container)를 띄운다. 패키지를 설치하는 때와 실제 컴퓨터(호스트)의 모델 파일을 연결하고 GPU와 포트를 쓸 수 있게 되는 때는 다르다.


개발 환경인 `AI-Container-Suite`와 그림을 만드는 도구인 `ComfyUI` 래퍼의 설정 파일을 나란히 놓고 비교했다. 직접 돌려 보지는 않았고, 이미지 빌드 뒤에도 남는 실행 조건이 어느 파일과 단계에 놓여 있는지 설정을 읽으며 정리했다.


## 패키지 설치와 프로세스 시작 시점


프로그램 실행에 필요한 패키지를 어느 시점에 설치하는지부터 두 저장소의 방식이 갈린다. `AI-Container-Suite`는 이미지 빌드 단계에 설치를 몰아넣고, `ComfyUI` 래퍼는 확장 기능 설치를 컨테이너 시작 단계로 넘긴다.


먼저 `AI-Container-Suite`는 이미지를 만드는 설계도인 `Dockerfile`에서 바탕이 될 베이스 이미지를 고른다. 여기서는 `nvidia/cuda:12.1.0-cudnn8-devel-ubuntu22.04`를 베이스 이미지로 삼았다. 그 위에 시스템 패키지를 깔고 미니콘다를 내려받아 프로젝트별 패키지 공간인 Conda 가상환경을 만든다. 이어서 가상환경 안에 `pip` 패키지까지 설치하는 과정이 모두 `RUN` 명령으로 적혀 있다. `RUN` 명령은 `docker build`로 이미지를 만들 때 실행되며, 이전 빌드 캐시가 재사용되면 매번 다시 실행되지는 않는다. 다만 같은 `Dockerfile`을 쓰더라도 버전이 고정되지 않은 외부 패키지가 그사이 바뀌면 나중에 다시 빌드할 때 다른 결과가 나올 수 있다.


반면 `ComfyUI` 래퍼는 설치 작업을 이미지 빌드와 컨테이너 실행 두 단계로 나누었다. `Dockerfile`은 `pytorch/pytorch:2.5.1-cuda12.1-cudnn9-runtime`을 베이스 이미지로 삼는다. 이 이미지 위에 `ComfyUI` 소스를 복제하고 `requirements.txt`를 설치한다. 그다음 컨테이너 시작 스크립트인 `entrypoint.sh`를 이미지 안으로 복사하는 작업까지만 빌드 단계에서 처리한다.


확장 기능인 `ComfyUI-Manager`, `Civicomfy`, `ComfyUI-Lora-Manager` 등의 커스텀 노드는 컨테이너가 시작될 때 설치된다. 시작 스크립트의 `install_node()` 함수는 대상 폴더가 이미 있으면 건너뛰고, 없을 때만 소스를 내려받아 추가 패키지를 설치한다. 그런데 이 스크립트는 일부 설치가 실패해도 경고만 남기고 다음 단계로 넘어간다. 만약 폴더만 만들어진 채 패키지 설치가 중간에 실패하면, 다음에 컨테이너를 다시 켜도 폴더가 이미 있어 설치를 건너뛴다. 서비스 시작 로그가 남고 포트가 열렸더라도 모든 확장 기능 설치가 끝났다고 단정할 수 없는 이유다.


![ComfyUI 래퍼에서 Dockerfile 빌드 후 컨테이너 시작 시 커스텀 노드 폴더 유무에 따라 추가 설치를 수행하고 8188 포트로 서비스를 여는 흐름도](/images/notion/tech-s12/image-1.png)


그림 1. ComfyUI 래퍼가 이미지 빌드 뒤 컨테이너 시작 시 커스텀 노드를 설치하고 8188 포트를 여는 흐름


## 볼륨 마운트와 데이터 보관 위치


컨테이너가 시작될 때 추가 설치를 진행하는 방식은 데이터를 어느 위치에 보관할지와도 맞물려 있다. 컨테이너를 지우고 다시 만들어도 사라지지 않아야 하는 데이터의 범위를 두 저장소가 서로 다르게 잡았기 때문이다.


`ComfyUI` 래퍼의 실행 설정은 호스트의 `./data/models`를 컨테이너 안의 `/opt/ComfyUI/models`에 연결한다. 학습된 모델 가중치와 입력 이미지, 출력 결과, 시작 스크립트가 설치하는 커스텀 노드까지 모두 호스트 폴더에 남도록 지정했다.


```yaml
volumes:
  - ./data/models:/opt/ComfyUI/models
  - ./data/input:/opt/ComfyUI/input
  - ./data/output:/opt/ComfyUI/output
  - ./data/custom_nodes:/opt/ComfyUI/custom_nodes
```


이처럼 호스트의 특정 폴더를 컨테이너 안의 경로에 직접 연결하는 방식을 **바인드 마운트**(bind mount)라고 부른다. `Dockerfile`의 `VOLUME`은 실행할 때 별도 저장 공간을 만들도록 이미지에 적어 두는 메타데이터다. 반면 호스트의 특정 폴더를 직접 이어 주는 바인드 마운트는 컨테이너 실행 옵션을 모아 둔 Compose 설정에서 따로 지정한다. 이때 바인드 마운트가 이미지 안의 같은 경로를 덮어쓰면 이미지에 원래 들어 있던 파일이 가려져 보이지 않을 수 있다. 서비스에서 모델 파일이 보이지 않을 때도 원인을 빈 폴더 하나로만 단정하기는 어렵다. 호스트에 파일이 실제로 있는지부터 마운트 경로, 접근 권한, 하위 폴더 구조, 프로그램이 인식하는 파일 형식까지 나누어 살펴봐야 한다.


Docker Compose는 컨테이너를 띄울 때 쓸 설정을 파일에서 읽는다. 바깥 폴더를 연결할 때는 어느 폴더를 어디에 붙일지 두 경로를 짝지어 적는다.


<figure class="program-screen"><a href="/media/programs/dev-docker-web-compose.webp" aria-label="그림 크게 보기"><img src="/media/programs/dev-docker-web-compose.webp" width="795" height="423" loading="lazy" decoding="async" alt="Docker Compose 설정에서 type은 bind이고 source와 target의 경로가 다르다."></a><figcaption>Docker 공식 문서의 연결 예시. source에는 바깥 폴더 ./static을, target에는 컨테이너에서 보일 위치 /opt/app/static을 적었다. <a href="https://docs.docker.com/engine/storage/bind-mounts/#use-a-bind-mount-with-docker-compose">Docker, Inc.</a></figcaption></figure>


반대로 `AI-Container-Suite`는 VS Code 안에서 컨테이너를 개발 환경으로 쓰는 개발 컨테이너(DevContainer) 방식을 택했다. 이 구성에서는 작업 폴더인 `/workspace`만 호스트의 프로젝트 폴더와 연결된다. `/opt/conda`에 깔린 Conda 가상환경과 시스템 패키지는 이미지를 이루는 레이어 안에 들어 있어 호스트에서 직접 접근할 필요가 없다. 호스트에는 작업할 코드만 두고 실행 환경은 모두 이미지 레이어 안에 보관한다.


![ComfyUI 래퍼는 데이터와 모델 경로 전체를 호스트에 바인드 마운트하고 AI-Container-Suite는 작업 폴더만 연결한 채 Conda 환경은 이미지 레이어에 두는 비교도](/images/notion/tech-s12/image-2.png)


그림 2. ComfyUI 래퍼와 AI-Container-Suite의 호스트 폴더 연결 범위와 실행 환경 보관 위치 비교


## 호스트 드라이버와 컨테이너 GPU 연결


폴더 연결이 끝났더라도 AI 모델을 돌리려면 호스트에 장착된 GPU를 컨테이너 안에서 인식해야 한다. 여기에는 장치를 제어하는 호스트 드라이버, 컨테이너를 띄우는 런타임, 컨테이너 안의 GPU 연산용 CUDA 라이브러리가 차례대로 관여한다.


`ComfyUI` 래퍼 설정에는 드라이버와 CUDA 버전을 맞춰 베이스 이미지를 골랐다는 주석이 남아 있다. 다만 이 주석에 적힌 설명을 모든 환경에 적용되는 규칙으로 삼을 수는 없다. 터미널에서 `nvidia-smi`를 실행해 보이는 `CUDA Version`은 현재 설치된 CUDA 툴킷 버전이 아니다. 이 값은 호스트 드라이버가 지원하는 CUDA 버전이므로 실제로 설치된 툴킷 버전은 따로 살펴봐야 한다. 또한 NVIDIA의 [CUDA 호환성 문서](https://docs.nvidia.com/deploy/cuda-compatibility/minor-version-compatibility.html)는 같은 메이저 버전 안의 부 버전 호환성을 따로 설명한다. 버전 조합에 따라 쓸 수 있는 기능과 GPU용 중간 코드인 PTX 제약도 함께 따져야 한다. 결국 "535 드라이버면 CUDA 12.2까지만 가능하다" 같은 한 줄 판단만으로는 호환성을 단정할 수 없다.


Compose 설정에서 GPU를 예약하는 항목도 호스트 장치와 Docker 런타임이 먼저 갖춰져 있어야 동작한다. 저장소 주석에는 실행할 때 `--compatibility` 옵션이 필요하다고 적혀 있다. 하지만 현재 Docker 공식 문서의 예제는 이 옵션 없이 `docker compose up`만으로 GPU를 예약한다. 특정 시점에 적힌 주석을 모든 Compose 버전의 필수 조건으로 일반화할 수 없는 까닭이다.


`AI-Container-Suite`의 NVIDIA 환경 변수도 이미지를 빌드할 때가 아니라 컨테이너 실행 시점에 해석되는 설정이다. 컨테이너에서 GPU를 쓰려면 장치 노출과 실행 권한, 호스트 드라이버, 내부 라이브러리와 프레임워크 빌드가 모두 맞아야 한다. 장치에 접근한 뒤 실제로 모델을 올릴 GPU 메모리가 충분한지도 따로 살펴봐야 한다.


![호스트 GPU와 드라이버, 컨테이너 런타임과 Toolkit, 내부 라이브러리와 PyTorch 확인을 거쳐 모델 실행 여부를 판별하는 흐름도](/images/notion/tech-s12/image-3.png)


그림 3. 호스트 GPU 드라이버와 컨테이너 런타임, 내부 라이브러리를 거쳐 모델 실행까지 이어지는 의존 흐름


## 가상환경 생성과 셸 활성화 방식


패키지 설치와 GPU 연결이 끝났더라도 컨테이너 안에서 프로그램이 돌 가상환경이 켜져 있지 않으면 필요한 라이브러리를 찾지 못한다. 가상환경이 켜지는 방식은 명령어를 받아 실행하는 **셸**(shell)이 언제, 어떻게 열리는지에 따라 달라진다.


`AI-Container-Suite`의 `Dockerfile`은 `conda env create -f /tmp/environment.yml` 명령을 실행한다. 이 명령으로 `pytorch_env` 환경을 만들고, 셸 설정 파일인 `~/.bashrc`에 `conda activate pytorch_env`를 추가한다. 그런데 뒤쪽 `RUN` 단계마다 `. $CONDA_DIR/etc/profile.d/conda.sh && conda activate pytorch_env`를 반복해 적었다.


이렇게 매번 반복해 적은 까닭은 이미지를 빌드할 때 `RUN` 단계의 셸이 동작하는 방식에 있다. 사람이 직접 접속하지 않고 명령만 실행하는 비대화형 `RUN` 셸은 `~/.bashrc` 설정을 자동으로 불러오지 않는다. 게다가 앞선 `RUN` 단계에서 켜 둔 가상환경 상태는 그 단계가 끝나면 사라져 다음 `RUN` 단계로 이어지지 않는다. 따라서 빌드 과정과 컨테이너가 켜진 뒤에 각각 어떤 셸을 쓰는지, 최종 프로세스를 실행하는 사용자가 누구인지까지 함께 살펴봐야 한다.


![비대화형 RUN 단계에서는 매번 conda.sh와 conda activate를 명시해야 하고 대화형 셸에서는 bashrc로 자동 활성화되는 구조 비교도](/images/notion/tech-s12/image-4.png)


그림 4. AI-Container-Suite의 비대화형 RUN 빌드와 대화형 셸 접속에서 Conda 환경이 켜지는 방식 비교


같은 저장소에 있는 CUDA 11.8용 구성은 베이스 이미지를 `nvidia/cuda:11.8.0-cudnn8-devel-ubuntu22.04`로 바꾼다. 이에 맞춰 가상환경 설정 파일에서도 `pytorch=2.0.*`과 `pytorch-cuda=11.8`을 지정했다. `Dockerfile` 구조는 거의 같고 설정 파일을 가져오는 `COPY` 경로만 `.devcontainer/cuda-11.8/environment.yml`을 가리킨다. 이처럼 CUDA 버전마다 베이스 이미지를 정하는 `Dockerfile`과 가상환경 패키지 설정을 한 쌍으로 묶어 관리한다. 두 파일을 나란히 보면 베이스 이미지와 가상환경 안의 프레임워크, CUDA 패키지 버전이 맞는지 대조할 수 있다. 다만 설정 파일에 적힌 버전 문자열의 차이만으로 실제 실행이 실패한다고 단정할 수는 없다. 메모리에 실제로 올라가는 라이브러리와 호스트 드라이버가 잘 맞물리는지는 컨테이너를 띄워 봐야 알 수 있다.


## 서비스 미응답 시 단계별 점검 순서


설치와 연결 단계를 실제 실행 순서대로 줄 세워 보면, 컨테이너 서비스가 응답하지 않을 때 어디서부터 원인을 찾을지 점검 순서가 잡힌다.

1. 이미지 빌드: `docker build`의 종료 결과와 `RUN` 단계 패키지 설치 로그
2. 컨테이너 시작: `docker compose up` 이후 컨테이너 상태와 `entrypoint` 실행 기록
3. 런타임 설치: `entrypoint`에서 실행하는 `git clone`, `pip install` 등 추가 설치 결과
4. 볼륨 마운트: 모델 등 호스트 파일 유무와 `user: ${UID:-1000}:${GID:-1000}` 접근 권한
5. GPU 접근: 호스트 드라이버와 컨테이너 CUDA 호환성, Container Toolkit 설치 상태
6. 서비스 포트: 컨테이너 내부 대기 포트와 `docker-compose` 포트 연결 설정

이 순서에서 이미지 빌드는 `Dockerfile`, 컨테이너 시작 뒤의 런타임 설치는 `entrypoint` 스크립트에 각각 대응한다. 볼륨은 호스트 경로와 권한에서, GPU 연결은 드라이버와 Container Toolkit에서, 포트는 `docker-compose` 설정에서 각각 살핀다. 이 대응 관계를 따라가면 눈앞의 로그가 전체 실행 과정 중 어느 단계까지 통과한 결과인지 가려낼 수 있다.


![이미지 빌드부터 서비스 포트까지 6단계 점검 순서와 그에 대응하는 Dockerfile, entrypoint.sh, 호스트 권한, 드라이버, docker-compose.yml 매핑도](/images/notion/tech-s12/image-5.png)


그림 5. 서비스 미응답 시 이미지 빌드부터 포트까지 점검하는 6단계 순서와 대응 설정 파일, 호스트 요소


## cloud-init의 다섯 부팅 단계


Twelve-Factor App 방법론은 코드 저장소를 실제 배포로 옮기는 과정을 빌드, 릴리스, 실행 세 단계로 엄격히 나눈다. 빌드 단계에서는 코드와 의존성 패키지를 가져와 실행 꾸러미로 묶고, 릴리스 단계에서 여기에 현재 환경 설정을 합친다. 마지막 실행 단계는 선택된 릴리스로 실행 환경에서 앱 프로세스를 띄우며, 실행 중에는 코드를 바꿀 수 없다. 클라우드 가상머신 같은 인스턴스를 초기화하는 `cloud-init`도 부팅 과정을 여러 단계로 나누어 순서대로 실행한다.


`cloud-init`은 서버가 켜질 때 `Detect`, `Local`, `Network`, `Config`, `Final` 다섯 단계를 차례로 거친다. 네트워크가 연결된 뒤 도는 `Network` 단계에서 디스크 파티션과 마운트 경로를 잡는 `disk_setup`, `mounts` 모듈이 실행된다. 이 단계가 끝나면 콘솔이나 SSH로 서버에 접속할 수 있는 상태가 된다. 하지만 패키지 설치나 사용자가 넘긴 셸 스크립트는 부팅의 맨 끝인 `Final` 단계에 가서야 돌아간다. 따라서 SSH 접속이 열렸더라도 추가 설치가 진행 중일 수 있어, 완료를 기다리는 외부 스크립트는 `cloud-init status --wait`로 대기할 수 있다.


리눅스의 `systemd`와 컨테이너 장치 규격인 `CDI`(Container Device Interface)도 시작 완료 알림과 장치 주입을 따로 다룬다. `systemd`에서는 알림 권한이 허용된 서비스 스크립트가 초기화를 마친 뒤 `systemd-notify`로 `READY=1`을 보내 시작 완료를 알린다. 서드파티 장치를 지원하는 `CDI` 규격은 기본 경로인 `/etc/cdi`나 `/var/run/cdi` 등 지정된 폴더에 JSON이나 YAML 명세 파일을 둔다. CDI가 활성화된 Podman이나 Docker, containerd에 정규화된 장치 이름을 넘기면 런타임이 해당 명세를 찾아 컨테이너 설정을 갱신한다. 컨테이너 밖의 배포 원칙과 인스턴스 부팅, 데몬 관리, 장치 규격에서도 빌드와 장치 연결, 시작 완료 판정을 별도 단계로 나누어 다룬다.


## 결론


컨테이너 기반 AI 서비스의 준비 과정은 이미지를 빌드하는 단계 하나로 끝나지 않는다. 패키지 설치와 호스트 폴더 연결, GPU 인식, 가상환경 활성화가 빌드와 실행 단계의 서로 다른 파일에 나뉘어 있기 때문이다. 서비스가 응답하지 않을 때도 포트가 열렸다는 로그만 볼 것이 아니라, 이미지 빌드부터 서비스 포트까지 6단계를 차례로 점검해야 한다.


설정 파일만 읽었을 뿐이라 빌드가 실제로 성공하는지와 실행 시점의 드라이버, 라이브러리 호환성, GPU 메모리 여유는 직접 띄워 봐야 알 수 있다. 프로세스가 올라와 내부 포트를 연 뒤에도 바깥 요청이 닿으려면 포트 바인딩과 방화벽, 리버스 프록시를 거쳐야 한다. 이 네트워크 경로를 점검하는 방법과, 패키지 설치를 어디까지 이미지 빌드에 고정하고 어디부터 시작 시점에 둘지는 다음 과제로 남겨 둔다.


## 참고

- [Compose Deploy Specification -- Docker Docs](https://docs.docker.com/reference/compose-file/deploy/)
- [GPU support in Docker Compose -- Docker Docs](https://docs.docker.com/compose/how-tos/gpu-support/)
- [Dev Container metadata reference -- containers.dev](https://containers.dev/implementors/json_reference/)
- [V. Build, release, run - The Twelve-Factor App](https://12factor.net/build-release-run)
- [Boot stages - cloud-init 26.2 documentation](https://docs.cloud-init.io/en/latest/explanation/boot.html)
- [systemd-notify - Freedesktop.org](https://www.freedesktop.org/software/systemd/man/systemd-notify.html)
- [Container Device Interface - cncf-tags - GitHub](https://github.com/cncf-tags/container-device-interface)

## 함께 읽기


먼저 읽을 글: [컨테이너를 지우면 학습 중에 저장한 파일은 어디에 남을까](https://blog.namuori.net/posts/tech-k23/), [HTTP 401과 403, 로그인과 권한을 나눠 읽기](https://blog.namuori.net/posts/tech-k24/)


이어 읽을 글: [스마트팜 서비스와 논문 실험의 코드를 따로 두는 이유](https://blog.namuori.net/posts/tech-03-03/), [text-generation-webui의 모델 로더와 Triton의 어텐션 커널](https://blog.namuori.net/posts/tech-05-03/), [Nanotron 분산 학습에서 전체 배치 크기는 어떻게 정해질까?](https://blog.namuori.net/posts/tech-06-03/), [음원 분리 모델에 긴 곡을 잘라 넣고 다시 이어 붙이기](https://blog.namuori.net/posts/tech-09-02/)
