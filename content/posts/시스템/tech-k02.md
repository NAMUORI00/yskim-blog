---
title: "프로세스마다 같은 가상 주소에서 다른 값이 읽히는 이유"
date: 2025-01-20
draft: false
slug: "tech-k02"
categories:
  - "시스템"
subcategories:
  - "메모리와 자료 구조"
tags:
  - "workflow"
summary: "프로세스마다 분리된 가상 주소 공간이 페이지 테이블을 거쳐 실제 물리 메모리에 연결되는 원리를 다룬다. Windows에서 다른 프로세스의 메모리를 읽을 때 거치는 핸들 권한 검사와 페이지 상태 검사 과정을 함께 설명한다."
cover: ""
canonical: ""
comments: false
notion_id: "3dbdcd44-779f-818a-87b3-e0ba24f4e54c"
generated_by: "notion"
---
실행 중인 두 프로그램이 똑같이 `0x00401000` 주소를 읽어도 서로 다른 값이 나온다. 외부 도구가 대상 프로그램의 `0x00401000`을 읽으려 할 때는 운영체제의 권한 검사도 통과해야 한다. 메모리의 바이트 열을 자료형에 맞춰 해석하기 전에 주소와 권한 조건부터 따져 봐야 하는 이유다.


실행 중인 프로그램인 프로세스는 각자 분리된 주소 공간을 쓴다. 그래서 주소 숫자가 같아도 프로세스에 따라 실제 메모리 위치가 달라진다. Windows에서 다른 프로세스의 메모리에 접근하려면 주소 변환과 별개로 운영체제가 정한 접근 규칙도 충족해야 한다.


## 가상 주소 공간의 구조


운영체제는 프로세스에 실제 RAM의 물리 주소를 그대로 주지 않는다. 그 대신 프로세스마다 따로 제공하는 **가상 주소**(virtual address)를 쓰게 한다. 포인터로 표현할 수 있는 가상 주소의 범위와 실제 물리 RAM에 확보된 용량은 별개여서 Windows의 주소 공간을 볼 때도 둘을 구분해야 한다.


가상 주소가 모인 전체 범위인 가상 주소 공간은 크게 일반 프로그램이 사용하는 사용자 영역과 운영체제 핵심부가 사용하는 커널 영역으로 나뉜다. 다음 표는 32비트 Windows에서 기본으로 삼는 2GB 대 2GB 분할 구조다. 이 분할 비율은 부팅 설정이나 운영체제 조건에 따라 달라질 수 있으며, 실제 물리 RAM에 올라와 있는 메모리양은 주소 범위와 별도로 관리된다.


| 영역     | 주소 범위                       | 용도                   |
| ------ | --------------------------- | -------------------- |
| 사용자 영역 | `0x00000000` ~ `0x7FFFFFFF` | 프로세스의 코드, 데이터, 힙, 스택 |
| 커널 영역  | `0x80000000` ~ `0xFFFFFFFF` | 운영체제 커널이 사용          |


64비트 환경에서는 표현할 수 있는 주소 범위가 훨씬 넓어지는데, 정확한 상한선은 Windows 버전과 프로세스 구성 조건에 따라 달라진다. 다만 메모리를 읽고 분석할 때는 버전별 상한 숫자를 외우기보다, 다루려는 주소가 프로세스의 사용자 영역과 운영체제의 커널 영역 중 어디에 속하는지 구별하는 일이 중요하다.


![32비트 가상 주소 공간의 사용자 영역과 커널 영역 분할 및 물리 메모리 연결 구조](/images/notion/tech-k02/image-1.png)


그림 1. 32비트 Windows의 기본 가상 주소 공간 분할과 물리 메모리 매핑 개념도.


## 페이지 테이블과 주소 변환


사용자 영역의 주소 공간은 프로세스마다 서로 겹치지 않는 **사적** 공간으로 분리된다. 예를 들어 프로세스 A의 `0x00401000`과 프로세스 B의 `0x00401000`은 주소 숫자만 같을 뿐, 실제 물리 메모리에서는 서로 다른 위치에 연결된다.


운영체제는 메모리를 일정한 크기의 조각인 페이지 단위로 나누어 관리한다. 가상 주소를 실제 물리 주소로 바꾸는 작업은 가상 페이지와 물리 메모리 위치를 짝지어 기록한 표인 **페이지 테이블**(page table)이 중개한다. 운영체제는 프로세스마다 별도의 페이지 테이블을 유지한다. CPU는 메모리에 접근할 때 현재 프로세스의 페이지 테이블에 적힌 연결 정보인 매핑을 따라 주소를 변환한다. 이때 최근 변환 결과를 CPU 내부 캐시인 TLB에 보관해 두면 매번 페이지 테이블을 다시 읽는 비용을 줄일 수 있다.


예를 들어 프로세스 A의 페이지 테이블에는 가상 주소 `0x00401000`을 물리 주소 `0x1A3000`으로 연결하는 매핑이 들어 있다. 이 상태에서 프로세스 A가 `0x00401000`을 읽으면 CPU는 물리 메모리 `0x1A3000`에서 데이터를 가져온다. 반면 프로세스 B가 같은 가상 주소 `0x00401000`을 읽으면 CPU는 프로세스 B의 페이지 테이블을 따라 `0x5B7000` 같은 전혀 다른 물리 주소를 참조한다.


![프로세스 A와 프로세스 B의 같은 가상 주소 0x00401000이 각 페이지 테이블을 통해 물리 주소 0x1A3000과 0x5B7000에 각각 매핑되는 다이어그램](/images/notion/tech-k02/image-2.png)


그림 2. 같은 가상 주소가 프로세스별 페이지 테이블을 거쳐 서로 다른 물리 주소에 연결되는 구조.


그림 2처럼 서로 다른 물리 페이지에 연결된 사적 메모리는 한 프로세스가 값을 써도 다른 프로세스의 데이터를 덮어쓰지 않는다. 다만 운영체제가 허용한 공유 메모리 영역에서는 여러 프로세스가 같은 물리 페이지를 함께 가리킬 수 있다. 따라서 모든 가상 페이지가 언제나 서로 다른 물리 메모리에 연결된다고 단정할 수는 없다.


이처럼 프로세스마다 분리된 페이지 테이블은 주소 공간 격리의 기반이 된다.


## 핸들 발급과 메모리 조회


가상 주소 공간이 프로세스마다 분리되어 있으므로 한 프로세스가 다른 프로세스의 메모리를 포인터로 직접 읽을 수는 없다. 다른 프로세스의 주소 공간에 접근하려면 운영체제에 중개를 요청해야 하는데, Windows에서 이 경로의 시작점이 **핸들**(handle)이다. 핸들은 프로세스나 파일처럼 운영체제가 관리하는 자원에 접근할 때 운영체제가 발급해 주는 식별값이다.


대상 프로세스의 핸들은 `OpenProcess` 함수를 호출해 얻는다. 이때 대상 프로세스 ID와 함께 어떤 작업을 수행할지 나타내는 접근 권한을 지정해야 한다.


```c
HANDLE hProc = OpenProcess(
    PROCESS_VM_READ,   // 메모리 읽기 권한 요청
    FALSE,             // 핸들 상속 여부
    targetPid          // 대상 프로세스 ID
);
```


`OpenProcess`가 호출되면 운영체제는 호출자를 실행한 계정과 권한 정보가 담긴 보안 토큰을 살핀다. 대상 프로세스의 보안 서술자 안에는 누구에게 어떤 접근을 허용하거나 거부할지 적은 규칙 목록인 DACL이 들어 있다. 운영체제는 호출자의 보안 토큰과 요청한 권한을 대상 프로세스의 DACL과 대조해 핸들 발급 여부를 결정한다.


권한 검사에서 접근이 거부되면 `OpenProcess`는 `NULL`을 반환하고 오류 코드로 `ERROR_ACCESS_DENIED`를 남긴다. 다만 대상 프로세스 ID가 유효하지 않은 경우처럼 권한 외의 이유로도 호출이 실패할 수 있다. 따라서 반환값이 `NULL`인지만 보지 말고 오류 코드까지 함께 살펴 실패 원인을 구분해야 한다.


유효한 핸들을 얻은 뒤에는 `ReadProcessMemory` 함수에 핸들과 대상 프로세스의 가상 주소를 넘겨 데이터를 읽어 온다. 직접 만든 테스트 프로세스에서 메모리를 읽는 부분만 추리면 다음과 같다.


```c
uint8_t buffer[4];
SIZE_T bytesRead = 0;
BOOL ok = ReadProcessMemory(hProc, (LPCVOID)0x00401000,
                            buffer, sizeof(buffer), &bytesRead);
// hProc의 유효성, ok와 bytesRead를 확인한 뒤에만 buffer를 해석한다.
// 사용을 마친 유효한 핸들은 CloseHandle(hProc)로 해제한다.
```


이 코드는 대상 프로세스의 가상 주소 `0x00401000`에서 4바이트를 읽어 `buffer`에 복사한다. 다만 핸들을 얻었다고 해서 메모리 읽기까지 자동으로 성공하지는 않는다. `ReadProcessMemory`가 성공하려면 핸들에 `PROCESS_VM_READ` 권한이 있어야 한다. 요청한 주소 범위의 페이지도 대상 프로세스 안에 실제로 매핑되어 읽을 수 있는 상태여야 한다. 그래서 핸들과 반환값 `ok`, 실제로 읽힌 바이트 수 `bytesRead`가 모두 정상인지 살펴본 뒤에만 `buffer`의 값을 해석해야 한다.


## 접근 권한 플래그의 조합


`OpenProcess`에 전달한 `PROCESS_VM_READ`처럼 접근 권한은 이진수 자리마다 권한 하나를 배정한 비트 플래그로 정의되어 있다. 프로세스를 다룰 때 자주 쓰는 접근 권한 플래그는 다음과 같다.


| 플래그                         | 값      | 의미                              |
| --------------------------- | ------ | ------------------------------- |
| `PROCESS_VM_READ`           | 0x0010 | `ReadProcessMemory`로 메모리 읽기     |
| `PROCESS_VM_WRITE`          | 0x0020 | `WriteProcessMemory`로 메모리 쓰기    |
| `PROCESS_VM_OPERATION`      | 0x0008 | 주소 공간 조작 (`VirtualProtectEx` 등) |
| `PROCESS_QUERY_INFORMATION` | 0x0400 | 토큰, 종료 코드, 우선순위 등 조회            |
| `PROCESS_TERMINATE`         | 0x0001 | `TerminateProcess`로 종료          |


여러 권한이 동시에 필요할 때는 같은 자리의 비트를 합치는 비트 OR(`|`) 연산으로 플래그를 조합한다. 예를 들어 `PROCESS_VM_READ | PROCESS_VM_OPERATION`을 지정하면 `0x0010 | 0x0008`을 계산해 `0x0018`이 된다. 이 값을 전달하면 메모리 읽기와 주소 공간 조작 권한을 한꺼번에 요청하게 된다. 두 값에 겹치는 비트가 없으므로 결과값은 두 숫자를 그대로 더한 값과 같다.


![PROCESS_VM_READ(0x0010)와 PROCESS_VM_OPERATION(0x0008)을 비트 OR 연산으로 합쳐 0x0018을 만드는 과정](/images/notion/tech-k02/image-3.png)


그림 3. 필요한 접근 권한 플래그만 비트 OR 연산으로 조합해 최소 권한을 요청하는 계산 예.


모든 접근 권한을 한 번에 요청하는 `PROCESS_ALL_ACCESS` 플래그도 있다. 하지만 메모리 읽기만 필요한 도구에서는 쓰기나 프로세스 종료 같은 불필요한 권한을 빼고 최소 권한만 요청하는 편이 낫다. 수행할 작업에 맞춰 요청 범위를 좁혀 두면 권한이 거부되었을 때 어느 작업 조건에서 막혔는지도 파악하기 쉽다.


## 보호 프로세스와 접근 경계


최소 권한만 골라 요청하더라도 일반 프로세스의 접근 검사 규칙만으로 모든 결과를 설명할 수는 없다. Windows의 **보호 프로세스**(protected process)는 보안상 중요한 프로세스를 보호하기 위해 메모리 읽기나 쓰기 같은 접근 권한에 추가 제한을 둔다. 따라서 관리자 권한이나 디버깅 권한이 있다는 이유만으로 모든 대상 프로세스에 접근할 수 있을 것이라 예상하면 실제 결과와 어긋날 수 있다.


보호 프로세스를 상대로 어떤 접근 권한이 허용되는지는 대상별 조건이 달라 공식 문서를 따로 살펴봐야 한다. 핸들 발급 단계의 접근 검사와 실제 메모리 읽기 단계의 페이지 상태 검사를 하나의 흐름으로 묶으면 그림 4와 같다.


![OpenProcess의 접근 허용 검사와 ReadProcessMemory의 페이지 읽기 가능 검사를 거치는 2단계 흐름도](/images/notion/tech-k02/image-4.png)


그림 4. 핸들 발급 단계의 접근 검사와 실제 메모리 읽기 단계의 페이지 상태 검사를 나눈 흐름도.


## 크롬 브라우저의 사이트 격리


프로세스마다 가상 주소 공간을 분리해 두는 원리는 오늘날 웹 브라우저의 보안 구조에서도 그대로 쓰인다. 다중 프로세스 브라우저라도 이전에는 서로 다른 웹 사이트의 문서를 같은 렌더러 프로세스에 함께 배치하곤 했다. 그러다 렌더러 침해 위험에 더해 Spectre나 Meltdown처럼 마이크로아키텍처 상태로 데이터가 새는 공격까지 등장하면서 여러 사이트를 한 프로세스에 두기 어려워졌다. Google은 프로세스 전체를 노리는 공격에 대응해 데스크톱 Chrome에 **사이트 격리**(Site Isolation) 구조를 도입했다. 각 렌더러 프로세스를 단일 사이트의 문서에만 묶어 두고 일부 교차 사이트 데이터도 걸러 내어 사이트별로 주소 공간을 분리한다.


다른 프로세스의 메모리를 읽는 API는 외부 분석 도구뿐 아니라 장애 기록을 남기는 크래시 덤프 수집기에서도 쓰인다. Windows에서 미니덤프 파일을 기록하는 `MiniDumpWriteDump` 함수가 대표적인 예다. 이 함수에 넘기는 대상 프로세스 핸들에는 `PROCESS_QUERY_INFORMATION`과 `PROCESS_VM_READ` 권한이 있어야 한다. 비정상 종료 직후처럼 이미 불안정한 프로세스가 자기 안에서 직접 덤프를 뜨면 로더 교착 상태 같은 부작용이 생길 수 있다. 그래서 공식 문서도 가급적 별도 프로세스에서 이 함수를 호출해 밖에서 정보를 기록하라고 권한다. 고장 난 프로세스 스스로 자기 메모리를 추스르기 어렵기 때문에 프로세스 경계 밖에서 읽는 경로가 따로 필요한 셈이다.


운영체제가 프로세스 간 메모리 읽기를 중개하고 같은 계정 안에서도 접근을 제한하는 구조는 Linux 커널에도 있다. Linux의 `process_vm_readv` 시스템 호출은 두 프로세스의 주소 공간 사이에서 데이터를 옮긴다. 이때 주소 공간 접근 권한이 없으면 `EPERM`, 읽으려는 영역이 대상의 접근 가능한 주소 공간 밖이면 `EFAULT` 오류를 남긴다. 여기에 Yama 보안 모듈의 `ptrace_scope`를 제한 단계인 1로 두면 같은 계정의 프로세스라도 아무 대상에나 `ptrace`로 붙을 수 없다. `CAP_SYS_PTRACE` 권한이 없으면 기본으로 하위 프로세스만 추적할 수 있고, 예외를 두려면 대상이 `prctl`로 디버거 PID 등을 지정해야 한다. 함수 이름과 설정 방식은 달라도 접근 권한 검사와 주소 유효성 검사를 나누고 권한 경계를 좁히는 원리는 운영체제를 가리지 않는다.


## 결론


다른 프로세스의 메모리를 읽는 과정은 페이지 테이블을 통한 주소 변환과 운영체제의 접근 검사로 나뉜다. 페이지 테이블은 가상 주소가 물리 메모리의 어느 위치로 연결되는지를 정하고, 핸들의 접근 권한과 대상 페이지의 상태는 그 메모리를 읽을 수 있는지를 정한다. 두 단계를 구분하면 메모리 읽기 도구를 만들 때 대상 프로세스 ID, 요청할 권한과 주소 범위, 단계별 반환값과 오류 코드를 왜 따로 기록하고 살펴야 하는지가 분명해진다.


다만 이 흐름은 가상 주소가 이미 물리 메모리에 매핑되어 있는 상황만 전제로 삼았다. 참조하려는 가상 주소에 물리 메모리 매핑이 아직 없거나 페이지 권한이 맞지 않을 때 CPU와 운영체제가 이를 처리하는 과정은 아직 확인하지 않았다. 이러한 예외 처리 과정, 페이지 테이블을 여러 단계로 나누는 구조와 이유, 단계별 가상 주소 인덱스 비트, TLB가 변환 비용을 줄이는 과정은 다음 글에서 이어간다.


---


## 참고

- [Virtual Address Space - Microsoft Learn](https://learn.microsoft.com/en-us/windows/win32/memory/virtual-address-space)
- [Process Security and Access Rights - Microsoft Learn](https://learn.microsoft.com/en-us/windows/win32/procthread/process-security-and-access-rights)
- [OpenProcess function - Microsoft Learn](https://learn.microsoft.com/en-us/windows/win32/api/processthreadsapi/nf-processthreadsapi-openprocess)
- [Virtual Address Spaces (Windows drivers) - Microsoft Learn](https://learn.microsoft.com/en-us/windows-hardware/drivers/gettingstarted/virtual-address-spaces)
- [Site Isolation: Process Separation for Web Sites within the Browser](https://www.usenix.org/conference/usenixsecurity19/presentation/reis)
- [MiniDumpWriteDump function (minidumpapiset.h) - Win32 apps](https://learn.microsoft.com/en-us/windows/win32/api/minidumpapiset/nf-minidumpapiset-minidumpwritedump)
- [process_vm_readv(2) - Linux manual page](https://man7.org/linux/man-pages/man2/process_vm_readv.2.html)
- [Yama - The Linux Kernel documentation](https://docs.kernel.org/admin-guide/LSM/Yama.html)

## 함께 읽기


먼저 읽을 글: [자료형과 바이트 순서로 읽는 메모리 덤프](https://blog.namuori.net/posts/tech-k01/)


이어 읽을 글: [CPU와 주변장치의 메모리 주소 변환, MMU와 IOMMU의 차이](https://blog.namuori.net/posts/tech-k04/), [16바이트 노드 두 개로 포인터 따라가기](https://blog.namuori.net/posts/tech-s01/), [윈도우에서 Secure Boot와 메모리 무결성이 각각 검사하는 것](https://blog.namuori.net/posts/tech-s03/), [Structly에서 메모리를 못 읽어도 화면에는 0이 뜰 수 있다](https://blog.namuori.net/posts/structly-memory-layout/)
